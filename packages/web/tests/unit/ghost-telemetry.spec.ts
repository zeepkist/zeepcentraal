import { describe, expect, it } from 'vitest'

import type { GhostPlaybackFrame, LoadedPlaybackGhost } from '../../app/types/ghost'
import { interpolateGhostFrame } from '../../app/utils/ghostScene'
import {
	placeTelemetryLabel,
	type TelemetryLabelBox,
	telemetryPaths,
	telemetryReading,
	telemetrySamples,
	telemetryScale,
	telemetryWindow,
} from '../../app/utils/ghostTelemetry'
import { formatTime } from '../../app/utils/recordTime'

function frame(
	time: number,
	speed?: number,
	armsUp?: boolean,
	braking?: boolean,
): GhostPlaybackFrame {
	return { time, speed, armsUp, braking, position: { x: time, y: 0, z: 0 } }
}
function run(frames: GhostPlaybackFrame[], time: number) {
	return { record: { time }, ghost: { frames } } as LoadedPlaybackGhost
}
describe('ghost telemetry', () => {
	it('keeps nearby labels separate and leaves room for the car', () => {
		const occupied: TelemetryLabelBox[] = []
		expect(placeTelemetryLabel(occupied, 100, 56, 116, 44, 225)).toBe(56)
		expect(placeTelemetryLabel(occupied, 110, 47, 116, 44, 225)).toBe(6)
		expect(placeTelemetryLabel(occupied, 110, 56, 116, 44, 225)).toBe(140)
		expect(placeTelemetryLabel(occupied, 110, 56, 116, 44, 225)).toBeNull()
		expect(placeTelemetryLabel(occupied, 430, 56, 116, 44, 225)).toBe(56)
	})
	it('uses shared scales and keeps overlapping controls independent', () => {
		const frames = [
			frame(0, 0, false, false),
			frame(1, 50, true, false),
			frame(2, 100, true, true),
			frame(3, 100, false, true),
			frame(4, 60, false, false),
		]
		expect(telemetryScale([frames, [frame(0, 128)]], false)).toEqual({ floor: 0, limit: 130 })
		const paths = telemetryPaths(frames, 8, 100)
		expect(paths.armsUp).toBe('M125 49H375')
		expect(paths.braking).toBe('M250 61H500')
		expect(paths.speed).toMatch(/L500 17\.2$/)
		expect(telemetryReading(interpolateGhostFrame(frames, 1.5), 1.5, run(frames, 4))).toEqual({
			speed: 75,
			armsUp: true,
			braking: false,
		})
	})
	it('does not invent inputs, bridge missing speed or repeat a finished run', () => {
		const frames = [
			frame(1, 0, undefined, false),
			frame(2, undefined, undefined, false),
			frame(3, 10, undefined, false),
		]
		expect(telemetryPaths(frames, 3, 10)).toEqual({
			armsUp: null,
			braking: '',
			speed: 'M333.33 40M1000 2',
		})
		const ghost = run(frames, 3)
		for (const time of [0, 4])
			expect(telemetryReading(interpolateGhostFrame(frames, time), time, ghost)).toBeNull()
		expect(telemetryReading(frames[1] ?? null, 2, ghost)?.speed).toBeNull()
	})
	it('keeps short braking taps and speed extrema even within a single graph column', () => {
		const frames = [
			frame(0, 10),
			frame(0.001, 120, false, true),
			frame(0.002, 0, false, false),
			frame(0.003, 10),
		]
		const paths = telemetryPaths(frames, 10, 120)
		expect(paths.speed).toContain('L0.1 2L0.2 40')
		expect(paths.braking).toBe('M0.1 61H0.2')
	})
	it('scales zoomed speeds across every ghost while ignoring distant samples', () => {
		const frames = [frame(0, 0), frame(1, 163), frame(3, 171), frame(6, 175), frame(9, 240)]
		const samples = telemetrySamples(frames, 2, 5)
		expect(samples.map((f) => f.time)).toEqual([1, 3, 6])
		expect(telemetryScale([samples, [frame(3, 178)]], true)).toEqual({ floor: 160, limit: 180 })
		expect(telemetrySamples(frames, 10, 15)).toEqual([])
	})
	it('keeps zoom windows within the replay and shows held inputs through both edges', () => {
		expect(telemetryWindow(1, 10, true)).toEqual({ start: 0, end: 5 })
		expect(telemetryWindow(9, 10, true)).toEqual({ start: 5, end: 10 })
		expect(telemetryWindow(3, 4, true)).toEqual({ start: 0, end: 4 })
		expect(telemetryWindow(6, 10, false)).toEqual({ start: 0, end: 10 })
		expect(telemetryPaths([frame(1, 20, true), frame(9, 25, true)], 8, 30, 3).armsUp).toBe(
			'M-400 49H1000',
		)
		expect(formatTime(59.9998)).toBe('1:00.000')
	})
})
