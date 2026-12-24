import { MeshoptDecoder } from 'meshoptimizer/decoder'
import * as THREE from 'three'

import { type GhostLightingData, validateGhostLightingData } from '../../shared/ghostLighting'
import type { ProtectedCheckpoint } from '../../shared/protectedMeshFormat'
import {
	GHOST_MODEL_SLOTS,
	type GhostModelSlot,
	PROTECTED_GHOST_MODEL_BUNDLE_VERSION,
	PROTECTED_MESH_BUNDLE_MAGIC,
	PROTECTED_MESH_BUNDLE_VERSION,
	PROTECTED_MESH_GROUP_FLAGS,
	PROTECTED_MESH_PRIMITIVE_MAGIC,
	PROTECTED_MESH_PRIMITIVE_VERSION,
	type ProtectedMeshMaterial,
	validateProtectedMeshMaterial,
} from '../../shared/protectedMeshFormat'

export type ProtectedMeshPrimitive = {
	geometry: THREE.BufferGeometry
	matrix: THREE.Matrix4
	nativeOnly?: boolean
	paintOffset?: THREE.Vector3Tuple
}

export type ProtectedMeshGroup = {
	primitives: ProtectedMeshPrimitive[]
	matrices: THREE.Matrix4[]
	materials: Array<ProtectedMeshMaterial | null>
	color: [number, number, number] | null
}

export type GhostSoapboxGeometries = {
	axles: THREE.BufferGeometry
	body: THREE.BufferGeometry
	character: THREE.BufferGeometry
	wheel: THREE.BufferGeometry
}

export type ProtectedLevelMeshBundle = {
	checkpoints?: ProtectedCheckpoint[]
	groups: ProtectedMeshGroup[]
	fallbackMatrices: THREE.Matrix4[]
	lighting?: GhostLightingData
}

export type ProtectedMeshLibraryOptions = {
	fetch?: typeof globalThis.fetch
	reportFallback?: (error: unknown) => void
}

const MAXIMUM_BUNDLE_BYTES = 64 * 1024 * 1024
const MAXIMUM_COLLECTION_COUNT = 100_000
const REFLECT_X_MATRIX = new THREE.Matrix4().makeScale(-1, 1, 1)
const KNOWN_GROUP_FLAGS = PROTECTED_MESH_GROUP_FLAGS.hasColor | PROTECTED_MESH_GROUP_FLAGS.reflectX

export class ProtectedMeshLibrary {
	private readonly fetchImplementation: typeof globalThis.fetch
	private readonly reportFallback: (error: unknown) => void
	private readonly promises = new Map<string, Promise<ProtectedLevelMeshBundle>>()
	private readonly bundles = new Set<ProtectedLevelMeshBundle>()
	private ghostModelsPromise: Promise<GhostSoapboxGeometries> | null = null
	private ghostModels: GhostSoapboxGeometries | null = null
	private disposed = false

	constructor(options: ProtectedMeshLibraryOptions = {}) {
		this.fetchImplementation = options.fetch ?? globalThis.fetch.bind(globalThis)
		this.reportFallback =
			options.reportFallback ??
			((error) => console.warn('Protected mesh bundle unavailable.', error))
	}

	load(levelId: number, assetUrl?: string) {
		const key = assetUrl ?? `/api/ghost-playback-assets/${encodeURIComponent(levelId)}`
		const cached = this.promises.get(key)
		if (cached) return cached
		const promise = this.fetchImplementation(key, {
			credentials: 'include',
			headers: { accept: 'application/vnd.zeepcentraal.mesh-bundle' },
		})
			.then(async (response) => {
				if (!response.ok)
					throw new Error(`Protected mesh request failed: ${response.status}`)
				const bytes = new Uint8Array(await response.arrayBuffer())
				if (bytes.byteLength === 0 || bytes.byteLength > MAXIMUM_BUNDLE_BYTES) {
					throw new Error('Protected mesh bundle has invalid size')
				}
				await MeshoptDecoder.ready
				const bundle = parseProtectedLevelMeshBundle(bytes)
				if (this.disposed) {
					disposeLevelBundle(bundle)
					throw new Error('Protected mesh library is disposed')
				}
				this.bundles.add(bundle)
				return bundle
			})
			.catch((error: unknown) => {
				this.promises.delete(key)
				this.reportFallback(error)
				throw error
			})
		this.promises.set(key, promise)
		return promise
	}

	loadGhostModels() {
		if (this.ghostModelsPromise) return this.ghostModelsPromise
		const promise = this.fetchImplementation('/api/ghost-playback-models', {
			credentials: 'omit',
			headers: { accept: 'application/vnd.zeepcentraal.mesh-bundle' },
		})
			.then(async (response) => {
				if (!response.ok) throw new Error(`Ghost model request failed: ${response.status}`)
				const bytes = new Uint8Array(await response.arrayBuffer())
				if (bytes.byteLength === 0 || bytes.byteLength > MAXIMUM_BUNDLE_BYTES) {
					throw new Error('Ghost model bundle has invalid size')
				}
				await MeshoptDecoder.ready
				const ghostModels = parseProtectedGhostModelBundle(bytes)
				if (this.disposed) {
					disposeGhostModels(ghostModels)
					throw new Error('Protected mesh library is disposed')
				}
				this.ghostModels = ghostModels
				return ghostModels
			})
			.catch((error: unknown) => {
				this.ghostModelsPromise = null
				this.reportFallback(error)
				throw error
			})
		this.ghostModelsPromise = promise
		return promise
	}

	dispose() {
		this.disposed = true
		for (const bundle of this.bundles) disposeLevelBundle(bundle)
		if (this.ghostModels) disposeGhostModels(this.ghostModels)
		this.bundles.clear()
		this.promises.clear()
		this.ghostModelsPromise = null
		this.ghostModels = null
	}
}

export function parseProtectedLevelMeshBundle(bytes: Uint8Array): ProtectedLevelMeshBundle {
	const parsed = parseProtectedBundle(bytes)
	if (![4, PROTECTED_MESH_BUNDLE_VERSION].includes(parsed.version)) {
		for (const geometry of parsed.common.values()) geometry.dispose()
		throw new Error('Level mesh bundle version 4 or 5 required; regenerate corpus')
	}
	for (const geometry of parsed.common.values()) geometry.dispose()
	return {
		groups: parsed.groups,
		fallbackMatrices: parsed.fallbackMatrices,
		lighting: parsed.lighting,
		checkpoints: parsed.checkpoints,
	}
}

export function parseProtectedGhostModelBundle(bytes: Uint8Array): GhostSoapboxGeometries {
	const parsed = parseProtectedBundle(bytes)
	if (parsed.groups.length !== 0 || parsed.fallbackMatrices.length !== 0) {
		for (const group of parsed.groups) {
			for (const primitive of group.primitives) primitive.geometry.dispose()
		}
		for (const geometry of parsed.common.values()) geometry.dispose()
		throw new Error('Ghost model bundle contains level geometry')
	}
	try {
		return {
			axles: requireCommon(parsed.common, GHOST_MODEL_SLOTS.axles),
			body: requireCommon(parsed.common, GHOST_MODEL_SLOTS.body),
			character: requireCommon(parsed.common, GHOST_MODEL_SLOTS.character),
			wheel: requireCommon(parsed.common, GHOST_MODEL_SLOTS.wheel),
		}
	} catch (error) {
		for (const geometry of parsed.common.values()) geometry.dispose()
		throw error
	}
}

function parseProtectedBundle(bytes: Uint8Array) {
	const allocated = new Set<THREE.BufferGeometry>()
	try {
		const reader = new BinaryReader(bytes)
		if (reader.uint32() !== PROTECTED_MESH_BUNDLE_MAGIC)
			throw new Error('Invalid mesh bundle magic')
		const version = reader.uint16()
		if (
			version !== PROTECTED_MESH_BUNDLE_VERSION &&
			version !== 4 &&
			version !== PROTECTED_GHOST_MODEL_BUNDLE_VERSION
		) {
			throw new Error('Unsupported mesh bundle version')
		}
		reader.skip(2 + 32)
		const groupCount = reader.count()
		const fallbackCount = reader.count()
		const commonCount = reader.count()
		if (version === PROTECTED_GHOST_MODEL_BUNDLE_VERSION && (groupCount || fallbackCount))
			throw new Error('Legacy level mesh bundle rejected; regenerate corpus')
		const groups: ProtectedMeshGroup[] = []
		for (let groupIndex = 0; groupIndex < groupCount; groupIndex += 1) {
			const payloadLength = reader.length()
			const matrixCount = reader.count()
			const red = reader.uint8()
			const green = reader.uint8()
			const blue = reader.uint8()
			const flags = reader.uint8()
			if ((flags & ~KNOWN_GROUP_FLAGS) !== 0)
				throw new Error('Invalid protected mesh group flags')
			const hasColor = (flags & PROTECTED_MESH_GROUP_FLAGS.hasColor) !== 0
			const reflectX = (flags & PROTECTED_MESH_GROUP_FLAGS.reflectX) !== 0
			const primitiveIndices: number[] = []
			const materials = Array.from({ length: reader.count() }, () => {
				primitiveIndices.push(reader.count())
				const flags = reader.uint32()
				if (flags & ~15) throw new Error('Invalid protected material flags')
				const color: [number, number, number] = [
					reader.float32(),
					reader.float32(),
					reader.float32(),
				]
				const opacity = reader.float32(),
					roughness = reader.float32(),
					metalness = reader.float32()
				const specular: [number, number, number] = [
					reader.float32(),
					reader.float32(),
					reader.float32(),
				]
				return flags & 1
					? validateProtectedMeshMaterial({
							color,
							opacity,
							roughness,
							metalness,
							specular,
							workflow: flags & 2 ? 'specular' : 'metallic',
							transparent: Boolean(flags & 4),
							doubleSided: Boolean(flags & 8),
						})
					: null
			})
			const sourcePrimitives = parsePrimitiveFile(reader.bytes(payloadLength), allocated)
			const seen = new Set<number>()
			const primitives = primitiveIndices.map((index) => {
				const primitive = sourcePrimitives[index]
				if (!primitive) throw new Error('Invalid protected submesh index')
				const nativeOnly = seen.has(index)
				seen.add(index)
				return { ...primitive, nativeOnly }
			})
			if (materials.length !== primitives.length)
				throw new Error('Protected material slot count mismatch')
			if (reflectX) {
				for (const primitive of sourcePrimitives) reflectPrimitiveX(primitive)
			}
			const matrices = Array.from({ length: matrixCount }, () => reader.matrix())
			groups.push({
				primitives,
				materials,
				matrices,
				color: hasColor ? [red / 255, green / 255, blue / 255] : null,
			})
		}
		const fallbackMatrices = Array.from({ length: fallbackCount }, () => reader.matrix())
		const common = new Map<GhostModelSlot, THREE.BufferGeometry>()
		for (let commonIndex = 0; commonIndex < commonCount; commonIndex += 1) {
			const slot = reader.uint8() as GhostModelSlot
			reader.skip(3)
			const primitives = parsePrimitiveFile(reader.bytes(reader.length()), allocated)
			const primitive = primitives[0]
			if (!primitive || primitives.length !== 1)
				throw new Error('Invalid common mesh payload')
			primitive.geometry.applyMatrix4(primitive.matrix)
			common.set(slot, primitive.geometry)
		}
		let lighting: GhostLightingData | undefined
		let checkpoints: ProtectedCheckpoint[] = []
		if (version === PROTECTED_MESH_BUNDLE_VERSION) {
			const trailer = JSON.parse(new TextDecoder().decode(reader.bytes(reader.length()))) as {
				lighting?: GhostLightingData
				checkpoints?: ProtectedCheckpoint[]
				paintOffsets?: THREE.Vector3Tuple[][]
				surfaces?: Array<Array<ProtectedMeshMaterial['surface'] | null>>
				emissions?: Array<Array<[number, number, number]>>
			}
			if (Array.isArray(trailer.checkpoints)) checkpoints = trailer.checkpoints
			if (trailer.lighting) lighting = validateGhostLightingData(trailer.lighting)
			if (!Array.isArray(trailer.emissions) || trailer.emissions.length !== groups.length)
				throw new Error('Protected emission group count mismatch')
			for (const [index, group] of groups.entries()) {
				const offsets = trailer.paintOffsets?.[index]
				if (offsets) {
					if (offsets.length !== group.primitives.length)
						throw new Error('Protected paint offset count mismatch')
					for (const [slot, primitive] of group.primitives.entries()) {
						const offset = offsets[slot]
						if (
							!Array.isArray(offset) ||
							offset.length !== 3 ||
							!offset.every(Number.isFinite)
						)
							throw new Error('Invalid protected paint offset')
						primitive.paintOffset = offset
					}
				}
				const emissions = trailer.emissions[index]
				if (!emissions || emissions.length !== group.materials.length)
					throw new Error('Protected emission slot count mismatch')
				for (const [slot, material] of group.materials.entries()) {
					if (material)
						validateProtectedMeshMaterial(
							Object.assign(material, {
								emissive: emissions[slot],
								surface: trailer.surfaces?.[index]?.[slot] ?? undefined,
							}),
						)
				}
			}
		}
		reader.finish()
		const retained = new Set([
			...groups.flatMap((group) => group.primitives.map((primitive) => primitive.geometry)),
			...common.values(),
		])
		for (const geometry of allocated) if (!retained.has(geometry)) geometry.dispose()
		return { groups, fallbackMatrices, common, version, lighting, checkpoints }
	} catch (error) {
		for (const geometry of allocated) geometry.dispose()
		throw error
	}
}

function parsePrimitiveFile(bytes: Uint8Array, allocated: Set<THREE.BufferGeometry>) {
	const reader = new BinaryReader(bytes)
	if (reader.uint32() !== PROTECTED_MESH_PRIMITIVE_MAGIC) {
		throw new Error('Invalid protected primitive magic')
	}
	if (reader.uint16() !== PROTECTED_MESH_PRIMITIVE_VERSION) {
		throw new Error('Unsupported protected primitive version')
	}
	const primitiveCount = reader.count16()
	const primitives: ProtectedMeshPrimitive[] = []
	for (let primitiveIndex = 0; primitiveIndex < primitiveCount; primitiveIndex += 1) {
		const matrix = reader.matrix()
		const vertexCount = reader.count()
		const indexCount = reader.count()
		const positionLength = reader.length()
		const normalLength = reader.length()
		const indexLength = reader.length()
		const indexSize = reader.uint8()
		reader.skip(3)
		if (indexSize !== 2 && indexSize !== 4) throw new Error('Invalid protected index size')
		const minimum = [reader.float32(), reader.float32(), reader.float32()] as const
		const maximum = [reader.float32(), reader.float32(), reader.float32()] as const
		const encodedPositions = reader.bytes(positionLength)
		const encodedNormals = reader.bytes(normalLength)
		const encodedIndices = reader.bytes(indexLength)
		const quantizedPositions = new Uint8Array(vertexCount * 8)
		MeshoptDecoder.decodeVertexBuffer(quantizedPositions, vertexCount, 8, encodedPositions)
		const positionValues = new Uint16Array(quantizedPositions.buffer)
		const positions = new Float32Array(vertexCount * 3)
		for (let index = 0; index < vertexCount; index += 1) {
			for (const axis of [0, 1, 2] as const) {
				const range = maximum[axis] - minimum[axis]
				positions[index * 3 + axis] =
					minimum[axis] + ((positionValues[index * 4 + axis] ?? 0) / 65_535) * range
			}
		}
		const geometry = new THREE.BufferGeometry()
		allocated.add(geometry)
		geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
		if (normalLength > 0) {
			const quantizedNormals = new Uint8Array(vertexCount * 8)
			MeshoptDecoder.decodeVertexBuffer(
				quantizedNormals,
				vertexCount,
				8,
				encodedNormals,
				'OCTAHEDRAL',
			)
			const normalValues = new Int16Array(quantizedNormals.buffer)
			const normals = new Float32Array(vertexCount * 3)
			for (let index = 0; index < vertexCount; index += 1) {
				for (let axis = 0; axis < 3; axis += 1) {
					normals[index * 3 + axis] = Math.max(
						-1,
						(normalValues[index * 4 + axis] ?? 0) / 32_767,
					)
				}
			}
			geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
		}
		const decodedIndices = new Uint8Array(indexCount * indexSize)
		MeshoptDecoder.decodeIndexBuffer(decodedIndices, indexCount, indexSize, encodedIndices)
		geometry.setIndex(
			indexSize === 2
				? new THREE.BufferAttribute(new Uint16Array(decodedIndices.buffer), 1)
				: new THREE.BufferAttribute(new Uint32Array(decodedIndices.buffer), 1),
		)
		if (normalLength === 0) geometry.computeVertexNormals()
		geometry.computeBoundingBox()
		geometry.computeBoundingSphere()
		primitives.push({ geometry, matrix })
	}
	reader.finish()
	return primitives
}

function reflectPrimitiveX(primitive: ProtectedMeshPrimitive) {
	const index = primitive.geometry.getIndex()
	if (!index || index.count % 3 !== 0) {
		throw new Error('Protected reflected mesh contains incomplete triangles')
	}
	primitive.geometry.applyMatrix4(REFLECT_X_MATRIX)
	for (let offset = 0; offset < index.count; offset += 3) {
		const second = index.getX(offset + 1)
		index.setX(offset + 1, index.getX(offset + 2))
		index.setX(offset + 2, second)
	}
	index.needsUpdate = true
	primitive.matrix.premultiply(REFLECT_X_MATRIX).multiply(REFLECT_X_MATRIX)
}

class BinaryReader {
	private readonly view: DataView
	private offset = 0

	constructor(private readonly source: Uint8Array) {
		this.view = new DataView(source.buffer, source.byteOffset, source.byteLength)
	}

	uint8() {
		this.ensure(1)
		return this.view.getUint8(this.offset++)
	}

	uint16() {
		this.ensure(2)
		const value = this.view.getUint16(this.offset, true)
		this.offset += 2
		return value
	}

	uint32() {
		this.ensure(4)
		const value = this.view.getUint32(this.offset, true)
		this.offset += 4
		return value
	}

	float32() {
		this.ensure(4)
		const value = this.view.getFloat32(this.offset, true)
		this.offset += 4
		return value
	}

	count() {
		const value = this.uint32()
		if (value > MAXIMUM_COLLECTION_COUNT) throw new Error('Protected mesh count exceeds limit')
		return value
	}

	count16() {
		const value = this.uint16()
		if (value > 4_096) throw new Error('Protected primitive count exceeds limit')
		return value
	}

	length() {
		const value = this.uint32()
		if (value > this.source.byteLength) throw new Error('Protected mesh length exceeds limit')
		return value
	}

	bytes(length: number) {
		this.ensure(length)
		const value = this.source.subarray(this.offset, this.offset + length)
		this.offset += length
		return value
	}

	matrix() {
		return new THREE.Matrix4().fromArray(Array.from({ length: 16 }, () => this.float32()))
	}

	skip(length: number) {
		this.ensure(length)
		this.offset += length
	}

	finish() {
		if (this.offset !== this.source.byteLength)
			throw new Error('Protected mesh has trailing data')
	}

	private ensure(length: number) {
		if (length < 0 || this.offset + length > this.source.byteLength) {
			throw new Error('Protected mesh bundle is truncated')
		}
	}
}

function requireCommon(common: Map<GhostModelSlot, THREE.BufferGeometry>, slot: GhostModelSlot) {
	const geometry = common.get(slot)
	if (!geometry) throw new Error('Protected mesh bundle is missing common geometry')
	return geometry
}

function disposeLevelBundle(bundle: ProtectedLevelMeshBundle) {
	const geometries = new Set<THREE.BufferGeometry>()
	for (const group of bundle.groups) {
		for (const primitive of group.primitives) geometries.add(primitive.geometry)
	}
	for (const geometry of geometries) geometry.dispose()
}

function disposeGhostModels(ghostModels: GhostSoapboxGeometries) {
	for (const geometry of new Set(Object.values(ghostModels))) geometry.dispose()
}
