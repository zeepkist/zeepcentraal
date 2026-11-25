import { describe, expect, it } from 'vitest'
import {
	dimensionFits,
	dimensionOffset,
	distanceSensor,
	sensorSignal,
} from '../../app/utils/distanceSensor'

describe('distance sensor', () => {
	it.each([
		[0, 3, 4],
		[90, -4, 3],
		[180, -3, -4],
		[270, 4, -3],
		[45, -Math.SQRT1_2, 7 * Math.SQRT1_2],
	])('projects displacement at %s degrees', (angle, x, z) => {
		const result = distanceSensor({ dx: 5, dz: 3 }, { dx: 2, dz: -1, ry: angle }, false)
		expect(result.dX).toBeCloseTo(x)
		expect(result.dZ).toBeCloseTo(z)
		expect(result.direct).toBe(5)
		expect(Math.hypot(result.dX, result.dZ)).toBeCloseTo(result.direct)
	})

	it('uses global axes regardless of sensor angle and preserves signed values', () => {
		expect(distanceSensor({ dx: -2, dz: -6 }, { dx: 1, dz: -2, ry: 90 }, true)).toEqual({
			direct: 5,
			dX: -3,
			dZ: -4,
		})
	})

	it('cleans zero components including coincident positions', () => {
		expect(distanceSensor({ dx: 0, dz: 1 }, { dx: 0, dz: 0, ry: 90 }, false).dZ).toBe(0)
		expect(distanceSensor({ dx: 2, dz: 3 }, { dx: 2, dz: 3, ry: 42 }, false)).toEqual({
			direct: 0,
			dX: 0,
			dZ: 0,
		})
	})

	it('rounds signal midpoints to even, including negative values', () => {
		expect([0.00005, 0.00015, -0.00005, -0.00015].map(sensorSignal)).toEqual([0, 2, 0, -2])
	})

	it('fits text only with room for both arrows and margins', () => {
		expect(dimensionFits(37.99, 20)).toBe(false)
		expect(dimensionFits(38, 20)).toBe(true)
	})

	it('keeps the dimension offset in bounds when the preferred side is outside', () => {
		expect(
			dimensionOffset({ x: 50, y: 290 }, { x: 150, y: 290 }, { x: 0, y: 18 }, 300, 300),
		).toEqual({ x: -0, y: -18 })
		expect(
			dimensionOffset({ x: 50, y: 100 }, { x: 150, y: 100 }, { x: 0, y: 18 }, 300, 300),
		).toEqual({ x: 0, y: 18 })
	})
})
