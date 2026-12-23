import { describe, expect, test } from 'bun:test'

import { compressSync } from '@napi-rs/lzma/lzma'
import protobuf from 'protobufjs'

import { decompressGzipBrowser, parseGhostBrowser } from './browser'
import { MaterialPhysicsState } from './enums'
import { parseGhost, parseGhostStatistics } from './index'
import { decodeProtobufGhostPayload, readProtobufFrames, readProtobufMetadata } from './protobuf'
import { parseV1 } from './v1'
import { parseV4 } from './v4'

function createV1Ghost(rotation: [number, number, number]): Uint8Array {
	const buffer = new Uint8Array(36)
	const view = new DataView(buffer.buffer)
	view.setInt32(0, 1, true)
	view.setInt32(4, 1, true)
	view.setFloat32(8, 0, true)
	view.setFloat32(12, 1, true)
	view.setFloat32(16, 2, true)
	view.setFloat32(20, 3, true)
	view.setFloat32(24, rotation[0], true)
	view.setFloat32(28, rotation[1], true)
	view.setFloat32(32, rotation[2], true)
	return buffer
}

function createV4Ghost(): Uint8Array {
	const buffer = new Uint8Array(55)
	const view = new DataView(buffer.buffer)
	let offset = 0
	view.setInt32(offset, 4, true)
	offset += 4
	view.setBigUint64(offset, 76_561_198_031_919_228n, true)
	offset += 8
	for (const cosmetic of [11, 22, 33]) {
		view.setInt32(offset, cosmetic, true)
		offset += 4
	}
	view.setUint8(offset++, 1)
	view.setInt32(offset, 1, true)
	offset += 4
	view.setFloat32(offset, 0, true)
	offset += 4
	for (const position of [1, 2, 3]) {
		view.setFloat32(offset, position, true)
		offset += 4
	}
	for (const rotation of [0, 7_071, 0, 7_071]) {
		view.setInt16(offset, rotation, true)
		offset += 2
	}
	view.setUint8(offset++, 128)
	view.setUint8(offset, 0)
	return buffer
}

function createProtobufMetadataPayload(): Uint8Array {
	const root = new protobuf.Root()
	const cosmetics = new protobuf.Type('Cosmetics')
		.add(new protobuf.Field('zeepkist', 1, 'int32'))
		.add(new protobuf.Field('frontWheels', 2, 'int32'))
		.add(new protobuf.Field('rearWheels', 3, 'int32'))
		.add(new protobuf.Field('paraglider', 4, 'int32'))
		.add(new protobuf.Field('horn', 5, 'int32'))
		.add(new protobuf.Field('hat', 6, 'int32'))
		.add(new protobuf.Field('glasses', 7, 'int32'))
		.add(new protobuf.Field('colorBody', 8, 'int32'))
		.add(new protobuf.Field('colorLeftArm', 9, 'int32'))
		.add(new protobuf.Field('colorRightArm', 10, 'int32'))
		.add(new protobuf.Field('colorLeftLeg', 11, 'int32'))
		.add(new protobuf.Field('colorRightLeg', 12, 'int32'))
		.add(new protobuf.Field('color', 13, 'int32'))
	const ghost = new protobuf.Type('Ghost')
		.add(new protobuf.Field('version', 1, 'int32'))
		.add(new protobuf.Field('steamId', 2, 'uint64'))
		.add(new protobuf.Field('cosmetics', 3, 'Cosmetics'))
		.add(new protobuf.Field('taggedUsername', 6, 'string'))
		.add(new protobuf.Field('color', 7, 'string'))
	root.define('test').add(cosmetics).add(ghost)
	return ghost
		.encode(
			ghost.fromObject({
				version: 6,
				steamId: '76561198031919228',
				taggedUsername: '<color=#fff>Player',
				color: '#a1b2c3d4',
				cosmetics: {
					zeepkist: 1,
					frontWheels: 2,
					rearWheels: 3,
					paraglider: 4,
					horn: 5,
					hat: 6,
					glasses: 7,
					colorBody: 8,
					colorLeftArm: 9,
					colorRightArm: 10,
					colorLeftLeg: 11,
					colorRightLeg: 12,
					color: 13,
				},
			}),
		)
		.finish()
}

function createV7ProtobufPayload(
	version = 7,
	surfaceState = MaterialPhysicsState.Ice2 | MaterialPhysicsState.Wood,
	sparseVectors = false,
): Uint8Array {
	const root = new protobuf.Root()
	const vector3 = new protobuf.Type('Vector3')
		.add(new protobuf.Field('x', 1, 'float'))
		.add(new protobuf.Field('y', 2, 'float'))
		.add(new protobuf.Field('z', 3, 'float'))
	const vector3Int = new protobuf.Type('Vector3Int')
		.add(new protobuf.Field('x', 1, 'int32'))
		.add(new protobuf.Field('y', 2, 'int32'))
		.add(new protobuf.Field('z', 3, 'int32'))
	const initialFrame = new protobuf.Type('InitialFrame')
		.add(new protobuf.Field('position', 1, 'Vector3'))
		.add(new protobuf.Field('rotation', 2, 'Vector3'))
		.add(new protobuf.Field('groundedWheelState', 7, 'int32'))
		.add(new protobuf.Field('surfaceState', 9, 'int32'))
	const deltaFrame = new protobuf.Type('DeltaFrame')
		.add(new protobuf.Field('time', 1, 'float'))
		.add(new protobuf.Field('position', 2, 'Vector3Int'))
		.add(new protobuf.Field('surfaceState', 10, 'int32'))
	const ghost = new protobuf.Type('Ghost')
		.add(new protobuf.Field('version', 1, 'int32'))
		.add(new protobuf.Field('initialFrame', 4, 'InitialFrame'))
		.add(new protobuf.Field('deltaFrames', 5, 'DeltaFrame', 'repeated'))
		.add(new protobuf.Field('evidenceJson', 8, 'string'))
	root.define('test').add(vector3).add(vector3Int).add(initialFrame).add(deltaFrame).add(ghost)
	return ghost
		.encode(
			ghost.fromObject({
				version,
				evidenceJson:
					version === 8
						? JSON.stringify({
								runUuid: 'test-run',
								levelUid: 'test-level',
								submissionLevel: '',
								canonicalHash: '',
								initialTime: 0,
								physicsInterval: 0.02,
								samples: [],
								events: [],
							})
						: undefined,
				initialFrame: {
					position: sparseVectors ? { y: 2 } : { x: 0, y: 0, z: 0 },
					rotation: sparseVectors ? { y: 90 } : undefined,
					groundedWheelState: 15,
					surfaceState,
				},
				deltaFrames: [
					{
						time: 1,
						position: { x: 100_000, y: 0, z: 0 },
						surfaceState: MaterialPhysicsState.None,
					},
				],
			}),
		)
		.finish()
}

describe('ghost playback parsing', () => {
	test.each([5, 6, 7, 8])(
		'preserves V%i vector defaults across worker transfer',
		async (version) => {
			const payload = createV7ProtobufPayload(version, MaterialPhysicsState.None, true)
			const decoded = decodeProtobufGhostPayload(payload)
			// Protobuf supplies omitted zero coordinates through its message prototype.
			expect(Object.hasOwn(decoded.initialFrame?.position ?? {}, 'x')).toBe(false)
			expect(Object.hasOwn(decoded.initialFrame?.rotation ?? {}, 'z')).toBe(false)
			const ghost = await parseGhostBrowser(new Uint8Array([1]), {
				decompressLzma: async () => payload,
			})
			const transferred = structuredClone(ghost)
			const native = await parseGhost(compressSync(payload))
			for (const parsed of [ghost, transferred, structuredClone(native)]) {
				expect(parsed.frames[0]?.position).toEqual({ x: 0, y: 2, z: 0 })
				expect(parsed.frames[1]?.position).toEqual({ x: 1, y: 2, z: 0 })
				for (const frame of parsed.frames) {
					expect(frame.rotation).toEqual({ x: 0, y: 90, z: 0 })
					for (const vector of [frame.position, frame.rotation]) {
						expect(Object.getPrototypeOf(vector)).toBe(Object.prototype)
						for (const axis of ['x', 'y', 'z'] as const) {
							expect(Object.hasOwn(vector ?? {}, axis)).toBe(true)
						}
					}
				}
			}
			expect(transferred).toEqual(ghost)
			expect(native).toEqual(ghost)
		},
	)

	test.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
		'rejects invalid protobuf coordinates %s before worker transfer',
		(value) => {
			const position = { x: 0, y: 2, z: 0 }
			for (const initialFrame of [
				{ position: { ...position, x: value } },
				{ position, rotation: { x: 0, y: value, z: 0 } },
			]) {
				expect(() =>
					readProtobufFrames({ version: 7, initialFrame, deltaFrames: [] }),
				).toThrow('Invalid protobuf ghost frame')
			}
		},
	)

	test('preserves legacy Euler rotation and exposes normalized orientation', () => {
		const ghost = parseV1(createV1Ghost([0, 90, 0]))

		expect(ghost.frames[0]?.rotation).toEqual({ x: 0, y: 90, z: 0 })
		expect(ghost.frames[0]?.orientation?.x).toBeCloseTo(0)
		expect(ghost.frames[0]?.orientation?.y).toBeCloseTo(Math.SQRT1_2)
		expect(ghost.frames[0]?.orientation?.z).toBeCloseTo(0)
		expect(ghost.frames[0]?.orientation?.w).toBeCloseTo(Math.SQRT1_2)
		expect(ghost.capabilities.orientation).toBe(true)
	})

	test('decodes V4 quaternion and legacy identity without losing uint64 precision', () => {
		const ghost = parseV4(createV4Ghost())

		expect(ghost.metadata).toMatchObject({
			steamId: '76561198031919228',
			color: null,
			cosmetics: { zeepkist: 11, hat: 22, color: 33 },
		})
		expect(ghost.frames[0]?.orientation?.y).toBeCloseTo(Math.SQRT1_2, 3)
		expect(ghost.frames[0]?.orientation?.w).toBeCloseTo(Math.SQRT1_2, 3)
	})

	test('decodes current protobuf metadata field numbers and exact Steam ID', () => {
		const decoded = decodeProtobufGhostPayload(createProtobufMetadataPayload())

		expect(readProtobufMetadata(decoded)).toEqual({
			steamId: '76561198031919228',
			taggedUsername: '<color=#fff>Player',
			color: '#A1B2C3D4',
			cosmetics: {
				zeepkist: 1,
				frontWheels: 2,
				rearWheels: 3,
				paraglider: 4,
				horn: 5,
				hat: 6,
				glasses: 7,
				colorBody: 8,
				colorLeftArm: 9,
				colorRightArm: 10,
				colorLeftLeg: 11,
				colorRightLeg: 12,
				color: 13,
			},
		})
	})

	test('rejects an already-rounded numeric protobuf Steam ID', () => {
		expect(readProtobufMetadata({ steamId: Number('76561198031919228') }).steamId).toBeNull()
	})

	test('uses browser parser for raw and injected-gzip legacy payloads', async () => {
		const payload = createV1Ghost([1, 2, 3])
		const decompressLzma = async () => {
			throw new Error('unexpected LZMA')
		}

		const raw = await parseGhostBrowser(payload, { decompressLzma })
		const gzip = await parseGhostBrowser(new Uint8Array([0x1f, 0x8b]), {
			decompressLzma,
			decompressGzip: async () => payload,
		})

		expect(raw.frames[0]?.rotation).toEqual({ x: 1, y: 2, z: 3 })
		expect(gzip.frames[0]?.rotation).toEqual({ x: 1, y: 2, z: 3 })
	})

	test.each([7, 8])('uses browser parser for V%i material physics telemetry', async (version) => {
		const ghost = await parseGhostBrowser(new Uint8Array([1]), {
			decompressLzma: async () => createV7ProtobufPayload(version),
		})

		expect(ghost.version).toBe(version)
		expect(ghost.capabilities.surfaces).toBe(true)
		expect(ghost.frames[0]?.surfaces).toEqual(['wood', 'ice2'])
		expect(ghost.frames[1]?.surfaces).toEqual([])
	})

	test.each([7, 8])(
		'uses native parser and statistics path for V%i material physics telemetry',
		async (version) => {
			const compressed = compressSync(createV7ProtobufPayload(version))
			const ghost = await parseGhost(compressed)
			const statistics = await parseGhostStatistics(compressed)

			expect(ghost.version).toBe(version)
			expect(ghost.frames[0]?.surfaces).toEqual(['wood', 'ice2'])
			expect(statistics.ghostVersion).toBe(version)
			expect(statistics.hasSurfaceData).toBe(true)
			expect(statistics.distanceOnWood).toBe(0.5)
			expect(statistics.distanceOnIce2).toBe(0.5)
			expect(statistics.timeOnWood).toBe(0.5)
			expect(statistics.timeOnIce2).toBe(0.5)
		},
	)

	test.each([5, 6, 7, 8])(
		'distinguishes V%i surface support from detected samples',
		async (version) => {
			const payload = createV7ProtobufPayload(version, MaterialPhysicsState.None)
			const browser = await parseGhostBrowser(new Uint8Array([1]), {
				decompressLzma: async () => payload,
			})
			const compressed = compressSync(payload)
			const native = await parseGhost(compressed)
			const statistics = await parseGhostStatistics(compressed)
			expect(browser.capabilities.surfaces).toBe(version >= 6)
			expect(native.capabilities.surfaces).toBe(version >= 6)
			expect(statistics.hasSurfaceData).toBe(version >= 6)
			if (version >= 7) {
				expect(browser.frames.every((frame) => frame.surfaces?.length === 0)).toBe(true)
				expect(native.frames.every((frame) => frame.surfaces?.length === 0)).toBe(true)
				expect(statistics.distanceOnTarmac).toBe(0)
				expect(statistics.timeOnTarmac).toBe(0)
				expect(statistics.distanceOnUnknown).toBe(1)
				expect(statistics.timeOnUnknown).toBe(1)
			} else if (version === 5) {
				expect(statistics.distanceOnTarmac).toBeNull()
				expect(statistics.timeOnTarmac).toBeNull()
			}
		},
	)

	test('bounds native browser gzip decompression output', async () => {
		const compressed = Bun.gzipSync(new Uint8Array(1_024))
		await expect(decompressGzipBrowser(compressed, 128)).rejects.toThrow(
			'Ghost replay exceeds decompression limit',
		)
	})
})
