import { expect, test } from 'bun:test'

import { decompress } from '@napi-rs/lzma/lzma'

import previous from '../../../../test/fixtures/ghost-v8.json'
import devices from '../../../../test/fixtures/ghost-v9-device.json'
import fixture from '../../../../test/fixtures/ghost-v9.json'
import { parseGhostBrowser } from './browser'
import { parseGhost, parseGhostStatistics } from './index'
import { decodeProtobufGhostPayload, iterateProtobufFrames } from './protobuf'
import { parseDecodedV9 } from './protobufVersions'
import { calculateGhostStatisticsFromIterable } from './statistics'
import type { GhostFrame } from './types'

test('V9 C# fixture preserves inputs, camera defaults and V8 evidence', async () => {
	const bytes = Uint8Array.fromHex(fixture.lzmaHex)
	const ghost = await parseGhost(bytes)
	expect(await parseGhostBrowser(bytes, { decompressLzma: decompress })).toEqual(ghost)
	expect(ghost.deviceType).toBe(3)
	expect(ghost.frames.every((frame) => frame.deviceType === undefined)).toBe(true)
	expect(ghost.frames.map((frame) => frame.cameraType)).toEqual([1, 0])
	expect(ghost.evidence?.initialTime).toBe(1.2)
	const stats = await parseGhostStatistics(bytes)
	expect(stats.deviceType).toBe(3)
	expect(stats.percentFirstPerson).toBe('1.0000')
	expect(stats).toEqual(calculateGhostStatisticsFromIterable(ghost.frames, 9, ghost.deviceType))
})

test('V9 stores active devices independently on every frame', async () => {
	const bytes = Uint8Array.fromHex(devices.lzmaHex)
	const ghost = await parseGhost(bytes)
	expect(await parseGhostBrowser(bytes, { decompressLzma: decompress })).toEqual(ghost)
	expect(ghost.frames.map((frame) => frame.deviceType)).toEqual([1, 2])
	expect((await parseGhostStatistics(bytes)).deviceType).toBe(3)

	const decoded = decodeProtobufGhostPayload(Uint8Array.fromHex(devices.protobufHex))
	const delta = decoded.deltaFrames?.[0]
	if (!decoded.initialFrame || !delta) throw new Error('Missing fixture frames')
	Reflect.deleteProperty(decoded.initialFrame, 'deviceType')
	Reflect.deleteProperty(delta, 'deviceType')
	decoded.deltaFrames = [1, 1, 3, 1, undefined, 0, 16].map((deviceType, index) => ({
		...delta,
		time: index + 2,
		...(deviceType === undefined ? {} : { deviceType }),
	}))
	expect(parseDecodedV9(decoded).frames.map((frame) => frame.deviceType)).toEqual([
		undefined,
		1,
		1,
		3,
		1,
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
	expect(legacy.percentFirstPerson).toBeNull()
	const decoded = decodeProtobufGhostPayload(Uint8Array.fromHex(fixture.protobufHex))
	decoded.deviceType = 0
	expect(parseDecodedV9(decoded).deviceType).toBe(0)
	decoded.deviceType = 16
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
	expect(calculateGhostStatisticsFromIterable(frames, 9, 0).deviceType).toBe(0)
	expect(calculateGhostStatisticsFromIterable(frames, 8, 3).deviceType).toBeNull()
})
