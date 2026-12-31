import protobuf from 'protobufjs'

import { finite } from '../utils/finite'
import { remapByte } from '../utils/remapByte'
import { InputDevice, InputFlags, SoapboxFlags } from './enums'
import { assertGhostFrameCount } from './limits'
import { hasAnyCosmetic, normalizeGhostColor, optionalCosmeticId } from './metadata'
import { unityEulerToQuaternion } from './orientation'
import { surfacesFromState } from './surfaceState'
import type { GhostCosmetics, GhostFrame, GhostMetadata, Vector2, Vector3 } from './types'
import { readRunEvidence } from './v8Evidence'

const POSITION_MULTIPLIER = 100_000
const ROTATION_MULTIPLIER = 100

const root = new protobuf.Root()
const vector3Type = new protobuf.Type('Vector3')
	.add(new protobuf.Field('x', 1, 'float'))
	.add(new protobuf.Field('y', 2, 'float'))
	.add(new protobuf.Field('z', 3, 'float'))
const vector3IntType = new protobuf.Type('Vector3Int')
	.add(new protobuf.Field('x', 1, 'int32'))
	.add(new protobuf.Field('y', 2, 'int32'))
	.add(new protobuf.Field('z', 3, 'int32'))
const vector2IntType = new protobuf.Type('Vector2Int')
	.add(new protobuf.Field('x', 1, 'int32'))
	.add(new protobuf.Field('y', 2, 'int32'))
const cosmeticsType = new protobuf.Type('Cosmetics')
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
const initialFrameType = new protobuf.Type('InitialFrame')
	.add(new protobuf.Field('position', 1, 'Vector3'))
	.add(new protobuf.Field('rotation', 2, 'Vector3'))
	.add(new protobuf.Field('speed', 3, 'uint32'))
	.add(new protobuf.Field('steering', 4, 'uint32'))
	.add(new protobuf.Field('inputFlags', 5, 'int32'))
	.add(new protobuf.Field('soapboxFlags', 6, 'int32'))
	.add(new protobuf.Field('groundedWheelState', 7, 'int32'))
	.add(new protobuf.Field('slippingWheelState', 8, 'int32'))
	.add(new protobuf.Field('surfaceState', 9, 'int32'))
	.add(new protobuf.Field('localVelocity', 10, 'Vector3Int'))
	.add(new protobuf.Field('localAngularVelocity', 11, 'Vector3Int'))
	.add(new protobuf.Field('localGForce', 12, 'Vector2Int'))
	.add(new protobuf.Field('parkingBlockState', 13, 'bool'))
	.add(new protobuf.Field('monorailState', 14, 'bool'))
	.add(new protobuf.Field('ragdollState', 15, 'bool'))
	.add(new protobuf.Field('ragdollPosition', 16, 'Vector3Int'))
	.add(new protobuf.Field('ragdollRotation', 17, 'Vector3Int'))
	.add(new protobuf.Field('cameraType', 18, 'int32'))
	.add(new protobuf.Field('deviceType', 19, 'int32'))
const deltaFrameType = new protobuf.Type('DeltaFrame')
	.add(new protobuf.Field('time', 1, 'float'))
	.add(new protobuf.Field('position', 2, 'Vector3Int'))
	.add(new protobuf.Field('rotation', 3, 'Vector3Int'))
	.add(new protobuf.Field('speed', 4, 'uint32'))
	.add(new protobuf.Field('steering', 5, 'uint32'))
	.add(new protobuf.Field('inputFlags', 6, 'int32'))
	.add(new protobuf.Field('soapboxFlags', 7, 'int32'))
	.add(new protobuf.Field('groundedWheelState', 8, 'int32'))
	.add(new protobuf.Field('slippingWheelState', 9, 'int32'))
	.add(new protobuf.Field('surfaceState', 10, 'int32'))
	.add(new protobuf.Field('localVelocity', 11, 'Vector3Int'))
	.add(new protobuf.Field('localAngularVelocity', 12, 'Vector3Int'))
	.add(new protobuf.Field('localGForce', 13, 'Vector2Int'))
	.add(new protobuf.Field('parkingBlockState', 14, 'bool'))
	.add(new protobuf.Field('monorailState', 15, 'bool'))
	.add(new protobuf.Field('ragdollState', 16, 'bool'))
	.add(new protobuf.Field('ragdollPosition', 17, 'Vector3Int'))
	.add(new protobuf.Field('ragdollRotation', 18, 'Vector3Int'))
	.add(new protobuf.Field('cameraType', 19, 'int32'))
	.add(new protobuf.Field('deviceType', 20, 'int32'))
const ghostType = new protobuf.Type('Ghost')
	.add(new protobuf.Field('version', 1, 'int32'))
	.add(new protobuf.Field('steamId', 2, 'uint64'))
	.add(new protobuf.Field('cosmetics', 3, 'Cosmetics'))
	.add(new protobuf.Field('initialFrame', 4, 'InitialFrame'))
	.add(new protobuf.Field('deltaFrames', 5, 'DeltaFrame', 'repeated'))
	.add(new protobuf.Field('taggedUsername', 6, 'string'))
	.add(new protobuf.Field('color', 7, 'string'))
	.add(new protobuf.Field('evidenceJson', 8, 'string'))
	.add(new protobuf.Field('deviceType', 9, 'int32'))

root.define('gtr')
	.add(vector3Type)
	.add(vector3IntType)
	.add(vector2IntType)
	.add(cosmeticsType)
	.add(initialFrameType)
	.add(deltaFrameType)
	.add(ghostType)

export type DecodedProtobufGhost = {
	deviceType?: number
	evidenceJson?: string
	version?: number
	steamId?: string | number | bigint | { toString(): string }
	cosmetics?: {
		zeepkist?: number
		frontWheels?: number
		rearWheels?: number
		paraglider?: number
		horn?: number
		hat?: number
		glasses?: number
		colorBody?: number
		colorLeftArm?: number
		colorRightArm?: number
		colorLeftLeg?: number
		colorRightLeg?: number
		color?: number
	}
	taggedUsername?: string
	color?: string
	initialFrame?: {
		position?: Vector3
		rotation?: Vector3
		speed?: number
		steering?: number
		inputFlags?: number
		soapboxFlags?: number
		groundedWheelState?: number
		slippingWheelState?: number
		surfaceState?: number
		localVelocity?: Vector3
		localAngularVelocity?: Vector3
		localGForce?: Vector2
		parkingBlockState?: boolean
		monorailState?: boolean
		cameraType?: number
		deviceType?: number
		ragdollState?: boolean
		ragdollPosition?: Vector3
		ragdollRotation?: Vector3
	}
	deltaFrames?: Array<{
		time?: number
		position?: Vector3
		rotation?: Vector3
		speed?: number
		steering?: number
		inputFlags?: number
		soapboxFlags?: number
		groundedWheelState?: number
		slippingWheelState?: number
		surfaceState?: number
		localVelocity?: Vector3
		localAngularVelocity?: Vector3
		localGForce?: Vector2
		parkingBlockState?: boolean
		monorailState?: boolean
		cameraType?: number
		deviceType?: number
		ragdollState?: boolean
		ragdollPosition?: Vector3
		ragdollRotation?: Vector3
	}>
}

export function decodeProtobufGhostPayload(buffer: Uint8Array): DecodedProtobufGhost {
	return ghostType.decode(buffer) as unknown as DecodedProtobufGhost
}

export function readProtobufMetadata(decoded: DecodedProtobufGhost): GhostMetadata {
	const cosmetics = protobufCosmetics(decoded.cosmetics)
	return {
		steamId: protobufUInt64ToString(decoded.steamId),
		taggedUsername:
			typeof decoded.taggedUsername === 'string' && decoded.taggedUsername.length > 0
				? decoded.taggedUsername
				: null,
		color: normalizeGhostColor(decoded.color),
		cosmetics: hasAnyCosmetic(cosmetics) ? cosmetics : null,
	}
}

export function readDeviceType(decoded: { deviceType?: number }): InputDevice | null {
	if (!Object.hasOwn(decoded, 'deviceType')) return null
	const device = decoded.deviceType
	return device !== undefined &&
		Number.isInteger(device) &&
		device >= InputDevice.None &&
		device <= InputDevice.All
		? device
		: null
}

export function readProtobufFrames(decoded: DecodedProtobufGhost): GhostFrame[] {
	return [...iterateProtobufFrames(decoded)]
}

export function* iterateProtobufFrames(decoded: DecodedProtobufGhost): Generator<GhostFrame> {
	if (!decoded.initialFrame?.position || !decoded.deltaFrames) {
		throw new Error('Invalid protobuf ghost')
	}
	if (!decoded.version || ![5, 6, 7, 8, 9].includes(decoded.version)) {
		throw new Error(`Unsupported protobuf ghost version ${decoded.version}`)
	}
	assertGhostFrameCount(decoded.deltaFrames.length + 1)
	const version = decoded.version as 5 | 6 | 7 | 8 | 9
	const hasExtendedTelemetry = version >= 6
	// Materialize protobuf defaults before worker transfer drops message prototypes.
	let position = copyVector3(decoded.initialFrame.position)
	let rotation = decoded.initialFrame.rotation
		? copyVector3(decoded.initialFrame.rotation)
		: undefined
	// protobuf defaults live on the prototype. Only an explicit zero switches to third person.
	let cameraType =
		version === 9 && Object.hasOwn(decoded.initialFrame, 'cameraType')
			? decoded.initialFrame.cameraType
			: undefined
	let ragdollActive = hasExtendedTelemetry && decoded.initialFrame.ragdollState === true
	let ragdollPosition = ragdollActive
		? requireUnscaledVector3(decoded.initialFrame.ragdollPosition, POSITION_MULTIPLIER)
		: undefined
	let ragdollRotation = ragdollActive
		? requireUnscaledVector3(decoded.initialFrame.ragdollRotation, ROTATION_MULTIPLIER)
		: undefined
	yield frameFromProtobuf(
		decoded.version >= 8 ? readRunEvidence(decoded).initialTime : 0,
		position,
		{
			...decoded.initialFrame,
			cameraType,
			ragdollPosition,
			ragdollRotation,
		},
		version,
		rotation,
	)
	for (const deltaFrame of decoded.deltaFrames) {
		if (version >= 9 && Object.hasOwn(deltaFrame, 'cameraType'))
			cameraType = deltaFrame.cameraType
		const delta = deltaFrame.position
		if (!delta || typeof deltaFrame.time !== 'number') {
			throw new Error('Invalid protobuf ghost frame')
		}
		position = {
			x: position.x + delta.x / POSITION_MULTIPLIER,
			y: position.y + delta.y / POSITION_MULTIPLIER,
			z: position.z + delta.z / POSITION_MULTIPLIER,
		}
		rotation = deltaFrame.rotation
			? unscaleVector3(deltaFrame.rotation, ROTATION_MULTIPLIER)
			: rotation
		if (hasExtendedTelemetry && ragdollActive && deltaFrame.ragdollState === false) {
			throw new Error('Invalid protobuf ghost ragdoll state')
		}
		if (hasExtendedTelemetry && deltaFrame.ragdollState === true) {
			const deltaRagdollPosition = requireUnscaledVector3(
				deltaFrame.ragdollPosition,
				POSITION_MULTIPLIER,
			)
			const deltaRagdollRotation = requireUnscaledVector3(
				deltaFrame.ragdollRotation,
				ROTATION_MULTIPLIER,
			)
			ragdollPosition = ragdollActive
				? addVector3(ragdollPosition, deltaRagdollPosition)
				: deltaRagdollPosition
			ragdollRotation = ragdollActive
				? addVector3(ragdollRotation, deltaRagdollRotation)
				: deltaRagdollRotation
			ragdollActive = true
		}
		yield frameFromProtobuf(
			deltaFrame.time,
			position,
			{
				...deltaFrame,
				cameraType,
				ragdollPosition: ragdollActive ? ragdollPosition : undefined,
				ragdollRotation: ragdollActive ? ragdollRotation : undefined,
			},
			version,
			rotation,
		)
	}
}

function protobufCosmetics(value: DecodedProtobufGhost['cosmetics']): GhostCosmetics {
	return {
		zeepkist: optionalCosmeticId(value?.zeepkist),
		frontWheels: optionalCosmeticId(value?.frontWheels),
		rearWheels: optionalCosmeticId(value?.rearWheels),
		paraglider: optionalCosmeticId(value?.paraglider),
		horn: optionalCosmeticId(value?.horn),
		hat: optionalCosmeticId(value?.hat),
		glasses: optionalCosmeticId(value?.glasses),
		colorBody: optionalCosmeticId(value?.colorBody),
		colorLeftArm: optionalCosmeticId(value?.colorLeftArm),
		colorRightArm: optionalCosmeticId(value?.colorRightArm),
		colorLeftLeg: optionalCosmeticId(value?.colorLeftLeg),
		colorRightLeg: optionalCosmeticId(value?.colorRightLeg),
		color: optionalCosmeticId(value?.color),
	}
}

function protobufUInt64ToString(value: DecodedProtobufGhost['steamId']): string | null {
	if (value === undefined || value === null) return null
	if (typeof value === 'number' && !Number.isSafeInteger(value)) return null
	const normalized = value.toString()
	return /^\d+$/.test(normalized) ? normalized : null
}

function frameFromProtobuf(
	time: number,
	position: Vector3,
	source: {
		rotation?: Vector3
		speed?: number
		steering?: number
		inputFlags?: number
		soapboxFlags?: number
		groundedWheelState?: number
		slippingWheelState?: number
		surfaceState?: number
		localVelocity?: Vector3
		localAngularVelocity?: Vector3
		localGForce?: Vector2
		parkingBlockState?: boolean
		monorailState?: boolean
		cameraType?: number
		deviceType?: number
		ragdollState?: boolean
		ragdollPosition?: Vector3
		ragdollRotation?: Vector3
	},
	version: 5 | 6 | 7 | 8 | 9,
	rotation = source.rotation,
): GhostFrame {
	if (
		!finite(time, position.x, position.y, position.z) ||
		(rotation && !finite(rotation.x, rotation.y, rotation.z))
	) {
		throw new Error('Invalid protobuf ghost frame')
	}
	const inputFlags = source.inputFlags ?? 0
	const soapboxFlags = source.soapboxFlags ?? 0
	const hasExtendedTelemetry = version >= 6
	const groundedWheelState = hasExtendedTelemetry ? (source.groundedWheelState ?? 0) : undefined
	const slippingWheelState = hasExtendedTelemetry ? source.slippingWheelState : undefined
	const surfaceState = hasExtendedTelemetry ? source.surfaceState : undefined
	const surfaces =
		typeof surfaceState !== 'number'
			? undefined
			: version === 6
				? surfacesFromState(surfaceState, 6)
				: version >= 7
					? surfacesFromState(surfaceState, 7)
					: undefined
	return {
		time,
		position,
		rotation,
		orientation: rotation ? unityEulerToQuaternion(rotation) : undefined,
		...(version >= 9
			? { cameraType: source.cameraType, deviceType: readDeviceType(source) || undefined }
			: {}),
		speed: source.speed,
		steering: remapByte(source.steering ?? 128, -1, 1),
		armsUp: (inputFlags & InputFlags.ArmsUp) !== 0,
		braking: (inputFlags & InputFlags.Braking) !== 0,
		horn: (inputFlags & InputFlags.Horn) !== 0,
		soap: (soapboxFlags & SoapboxFlags.Soap) !== 0,
		offroad: (soapboxFlags & SoapboxFlags.Offroad) !== 0,
		paraglider: (soapboxFlags & SoapboxFlags.Paraglider) !== 0,
		inAir: typeof groundedWheelState === 'number' ? groundedWheelState === 0 : undefined,
		wheelState: wheelStateFromSoapboxFlags(soapboxFlags),
		groundedWheelState,
		slippingWheelState,
		surfaceState,
		surfaces,
		localVelocity:
			hasExtendedTelemetry && source.localVelocity
				? unscaleVector3(source.localVelocity, POSITION_MULTIPLIER)
				: undefined,
		localAngularVelocity:
			hasExtendedTelemetry && source.localAngularVelocity
				? unscaleVector3(source.localAngularVelocity, ROTATION_MULTIPLIER)
				: undefined,
		localGForce:
			hasExtendedTelemetry && source.localGForce
				? unscaleVector2(source.localGForce, POSITION_MULTIPLIER)
				: undefined,
		parkingBlock: hasExtendedTelemetry ? source.parkingBlockState : undefined,
		monorail: hasExtendedTelemetry ? source.monorailState : undefined,
		ragdoll: hasExtendedTelemetry ? (source.ragdollState ?? false) : undefined,
		ragdollPosition: hasExtendedTelemetry ? source.ragdollPosition : undefined,
		ragdollRotation: hasExtendedTelemetry ? source.ragdollRotation : undefined,
	}
}

function copyVector3(value: Vector3): Vector3 {
	return { x: value.x, y: value.y, z: value.z }
}

function requireUnscaledVector3(value: Vector3 | undefined, multiplier: number): Vector3 {
	if (!value) throw new Error('Invalid protobuf ghost ragdoll frame')
	return unscaleVector3(value, multiplier)
}

function addVector3(left: Vector3 | undefined, right: Vector3): Vector3 {
	if (!left) throw new Error('Invalid protobuf ghost ragdoll state')
	return {
		x: left.x + right.x,
		y: left.y + right.y,
		z: left.z + right.z,
	}
}

function unscaleVector3(value: Vector3, multiplier: number): Vector3 {
	return {
		x: value.x / multiplier,
		y: value.y / multiplier,
		z: value.z / multiplier,
	}
}

function unscaleVector2(value: Vector2, multiplier: number): Vector2 {
	return {
		x: value.x / multiplier,
		y: value.y / multiplier,
	}
}

function wheelStateFromSoapboxFlags(soapboxFlags: number): number {
	let value = 0
	if ((soapboxFlags & SoapboxFlags.FrontLeft) !== 0) value |= 1 << 0
	if ((soapboxFlags & SoapboxFlags.FrontRight) !== 0) value |= 1 << 1
	if ((soapboxFlags & SoapboxFlags.RearLeft) !== 0) value |= 1 << 2
	if ((soapboxFlags & SoapboxFlags.RearRight) !== 0) value |= 1 << 3
	return value
}
