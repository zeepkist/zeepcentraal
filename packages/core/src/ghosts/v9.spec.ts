import { expect, test } from 'bun:test'

import { decompress } from '@napi-rs/lzma/lzma'

import previous from '../../../../test/fixtures/ghost-v8.json'
import devices from '../../../../test/fixtures/ghost-v9-device.json'
import fixture from '../../../../test/fixtures/ghost-v9.json'
import { parseGhostBrowser } from './browser'
import { INPUT_DEVICES, InputDevice, parseGhost, parseGhostStatistics } from './index'
import { decodeProtobufGhostPayload, iterateProtobufFrames, readDeviceType } from './protobuf'
import { parseDecodedV9 } from './protobufVersions'
import { calculateGhostStatisticsFromIterable } from './statistics'
import type { GhostFrame } from './types'

const { Keyboard, Controller, SteeringWheel, Other } = InputDevice
const mixed = Keyboard | Controller
const invalid = InputDevice.All + 1

test('device flags occupy consecutive bits in rounding order', () => {
	expect(INPUT_DEVICES.every((flag, index) => flag === 1 << index)).toBe(true)
	expect(INPUT_DEVICES.reduce((mask, flag) => mask | flag, InputDevice.None)).toBe(
		InputDevice.All,
	)
})

test('protobuf accepts every device combination and rejects invalid masks', () => {
	for (let deviceType = InputDevice.None; deviceType <= InputDevice.All; deviceType++) {
		expect(readDeviceType({ deviceType })).toBe(deviceType)
	}
	for (const deviceType of [-1, 0.5, invalid, Number.NaN]) {
		expect(readDeviceType({ deviceType })).toBeNull()
	}
})

test('V9 C# fixture preserves inputs, camera defaults and V8 evidence', async () => {
	const bytes = Uint8Array.fromHex(fixture.lzmaHex)
	const ghost = await parseGhost(bytes)
	expect(await parseGhostBrowser(bytes, { decompressLzma: decompress })).toEqual(ghost)
	expect(ghost.deviceType).toBe(mixed)
	expect(ghost.frames.every((frame) => frame.deviceType === undefined)).toBe(true)
	expect(ghost.frames.map((frame) => frame.cameraType)).toEqual([1, 0])
	expect(ghost.evidence?.initialTime).toBe(1.2)
	const stats = await parseGhostStatistics(bytes)
	expect(stats.deviceType).toBe(mixed)
	expect(stats.percentInputKeyboard).toBeNull()
	expect(stats.afk).toBeNull()
	expect(stats.percentFirstPerson).toBe('1.0000')
	expect(stats).toEqual(calculateGhostStatisticsFromIterable(ghost.frames, 9, ghost.deviceType))
})

test('V9 stores active devices independently on every frame', async () => {
	const bytes = Uint8Array.fromHex(devices.lzmaHex)
	const ghost = await parseGhost(bytes)
	expect(await parseGhostBrowser(bytes, { decompressLzma: decompress })).toEqual(ghost)
	expect(ghost.frames.map((frame) => frame.deviceType)).toEqual([Keyboard, Controller])
	expect((await parseGhostStatistics(bytes)).deviceType).toBe(mixed)

	const decoded = decodeProtobufGhostPayload(Uint8Array.fromHex(devices.protobufHex))
	const delta = decoded.deltaFrames?.[0]
	if (!decoded.initialFrame || !delta) throw new Error('Missing fixture frames')
	Reflect.deleteProperty(decoded.initialFrame, 'deviceType')
	Reflect.deleteProperty(delta, 'deviceType')
	decoded.deltaFrames = [
		Keyboard,
		Keyboard,
		mixed,
		Keyboard,
		undefined,
		InputDevice.None,
		invalid,
	].map((deviceType, index) => ({
		...delta,
		time: index + 2,
		...(deviceType === undefined ? {} : { deviceType }),
	}))
	expect(parseDecodedV9(decoded).frames.map((frame) => frame.deviceType)).toEqual([
		undefined,
		Keyboard,
		Keyboard,
		mixed,
		Keyboard,
		undefined,
		undefined,
		undefined,
	])
})

test('omitted ragdoll states default to false only with extended telemetry', () => {
	for (const version of [5, 6, 7, 8, 9]) {
		const decoded = decodeProtobufGhostPayload(Uint8Array.fromHex(fixture.protobufHex))
		decoded.version = version
		const states = [...iterateProtobufFrames(decoded)].map((frame) => frame.ragdoll)
		expect(states).toEqual(version >= 6 ? [false, false] : [undefined, undefined])
	}
})

test('V8 and missing or invalid masks stay unknown, zero means no input', async () => {
	const legacy = await parseGhostStatistics(Uint8Array.fromHex(previous.lzmaHex))
	expect(legacy.deviceType).toBeNull()
	expect(legacy.percentInputKeyboard).toBeNull()
	expect(legacy.afk).toBeNull()
	expect(legacy.percentFirstPerson).toBeNull()
	const decoded = decodeProtobufGhostPayload(Uint8Array.fromHex(fixture.protobufHex))
	decoded.deviceType = InputDevice.None
	expect(parseDecodedV9(decoded).deviceType).toBe(InputDevice.None)
	decoded.deviceType = invalid
	expect(parseDecodedV9(decoded).deviceType).toBeNull()
	Reflect.deleteProperty(decoded, 'deviceType')
	expect(parseDecodedV9(decoded).deviceType).toBeNull()
})

test('omitted camera state inherits the previous view, explicit unknown clears it', () => {
	const decoded = decodeProtobufGhostPayload(Uint8Array.fromHex(fixture.protobufHex))
	const delta = decoded.deltaFrames?.[0]
	if (!delta) throw new Error('Missing test delta')
	Reflect.deleteProperty(delta, 'cameraType')
	expect(parseDecodedV9(decoded).frames[1]?.cameraType).toBe(1)
	delta.cameraType = -1
	expect(parseDecodedV9(decoded).frames[1]?.cameraType).toBe(-1)
})

test('input shares split held devices and exclude idle and ragdoll intervals', () => {
	const frame = (time: number, deviceType?: InputDevice, ragdoll = false) => ({
		time,
		...(deviceType ? { deviceType } : {}),
		ragdoll,
		position: { x: 0, y: 0, z: 0 },
	})
	const shares = (frames: GhostFrame[], mask: InputDevice | null) => {
		const stats = calculateGhostStatisticsFromIterable(frames, 9, mask)
		return [
			stats.percentInputKeyboard,
			stats.percentInputController,
			stats.percentInputWheel,
			stats.percentInputOther,
		]
	}
	expect(
		shares(
			[
				frame(0, Keyboard),
				frame(60, Controller),
				frame(80, mixed),
				frame(90),
				frame(100, Other, true),
				frame(110),
			],
			mixed | Other,
		),
	).toEqual(['0.7222', '0.2778', '0.0000', '0.0000'])
	const threeDevices = Keyboard | SteeringWheel | Other
	expect(shares([frame(0, threeDevices), frame(1)], threeDevices)).toEqual([
		'0.3334',
		'0.0000',
		'0.3333',
		'0.3333',
	])
	expect(shares([frame(0), frame(1)], InputDevice.None)).toEqual(
		Array(INPUT_DEVICES.length).fill('0.0000'),
	)
	expect(shares([frame(0), frame(1)], null)).toEqual(Array(INPUT_DEVICES.length).fill(null))
	expect(
		calculateGhostStatisticsFromIterable([frame(0), frame(1)], 9, InputDevice.None).afk,
	).toBe(true)
	expect(calculateGhostStatisticsFromIterable([frame(0, mixed), frame(1)], 9, mixed).afk).toBe(
		false,
	)
	expect(calculateGhostStatisticsFromIterable([frame(0), frame(1)], 9, null).afk).toBeNull()
})

test('only driving intervals require camera coverage', () => {
	const frames = [
		{ time: 0, ragdoll: false, cameraType: 1 },
		{ time: 15, ragdoll: false, cameraType: 0 },
		{ time: 50, ragdoll: true, cameraType: -1 },
		{ time: 60, ragdoll: true, cameraType: -1 },
	].map((frame) => ({ ...frame, position: { x: 0, y: 0, z: 0 } }))
	const share = (values: GhostFrame[]) =>
		calculateGhostStatisticsFromIterable(values.values(), 9).percentFirstPerson
	expect(share(frames)).toBe('0.3000')
	expect(share(frames.map((frame) => ({ ...frame, ragdoll: false })))).toBeNull()
	expect(share(frames.map((frame) => ({ ...frame, cameraType: 0 })))).toBe('0.0000')
	expect(share(frames.slice(2))).toBeNull()
	expect(share(frames.slice(1, 3))).toBe('0.0000')
	expect(share([...frames].reverse())).toBeNull()
	expect(calculateGhostStatisticsFromIterable(frames, 9, InputDevice.None).deviceType).toBe(
		InputDevice.None,
	)
	expect(calculateGhostStatisticsFromIterable(frames, 8, mixed).deviceType).toBeNull()
})
