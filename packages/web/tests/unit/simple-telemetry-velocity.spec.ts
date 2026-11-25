import { unityEulerToQuaternion } from '@zeepkist/core/ghosts/shared'
import { Quaternion, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import {
	simpleTelemetryVelocity,
	velocityDriftFromPointer,
} from '../../app/utils/simpleTelemetryVelocity'

describe('simple telemetry horizontal velocity', () => {
	test.each([
		[0, 0, 0, 0, 100, 0, 0, 0],
		[0, 90, 0, 0, 100, 0, 9000, 9000],
		[90, 0, 0, 0, 0, -1, 0, 0],
		[0, 0, 90, 90, 0, 1, 0, 9000],
		[180, 0, 0, 0, -100, 0, 18000, 0],
	] as const)(
		'projects 36 km/h with pitch %i, yaw %i, roll %i and direction %i',
		(pitch, yaw, roll, drift, expectedDot, localYSign, expectedHeading, compassDirection) => {
			const result = simpleTelemetryVelocity(36, drift, { x: pitch, y: yaw, z: roll })
			expect(result.global.y).toBe(0)
			expect(Math.hypot(result.local.x, result.local.y, result.local.z)).toBeCloseTo(36)
			expect(result.upDot).toBe(expectedDot)
			expect(Math.sign(result.local.y)).toBe(localYSign)
			expect(result.heading).toBe(expectedHeading)
			expect(result.compass).toBe(compassDirection)
		},
	)

	test('matches inverse Unity rotation with combined Euler angles', () => {
		for (const rotation of [
			{ x: 37, y: 81, z: 123 },
			{ x: 270, y: 240, z: 15 },
		]) {
			const result = simpleTelemetryVelocity(23.4, 67, rotation)
			const q = unityEulerToQuaternion({ x: -rotation.x, y: rotation.y, z: -rotation.z })
			const inverse = new Quaternion(q.x, q.y, q.z, q.w).invert()
			const expected = new Vector3(result.global.x, 0, result.global.z).applyQuaternion(
				inverse,
			)
			expect(result.local.x).toBeCloseTo(expected.x, 10)
			expect(result.local.y).toBeCloseTo(expected.y, 10)
			expect(result.local.z).toBeCloseTo(expected.z, 10)
			const up = new Vector3(0, 1, 0).applyQuaternion(inverse.invert())
			expect(result.upDot).toBeCloseTo(Math.round(up.y * 100))
		}
	})

	test('reports horizontal speed consistently in hundredths of km/h', () => {
		const result = simpleTelemetryVelocity(36, 90, { x: 0, y: 0, z: 0 })
		expect(Math.floor(result.global.x * 100)).toBe(3600)
		expect(Math.floor(result.local.x * 100)).toBe(3600)
		expect(result.compass).toBe(9000)
		expect(result.drift).toBe(9000)
	})

	test('combines pitch and roll for the up vector and all three local axes', () => {
		const result = simpleTelemetryVelocity(10, 0, { x: 45, y: 0, z: 45 })
		expect(result.upDot).toBe(50)
		expect(result.global).toEqual({ x: 0, y: 0, z: 10 })
		expect(result.local.x).toBeCloseTo(5, 10)
		expect(result.local.y).toBeCloseTo(-5, 10)
		expect(result.local.z).toBeCloseTo(7.0710678118654755, 10)
	})

	test.each([
		[12.49, 12],
		[12.51, 13],
		[13.5, 14],
		[-12.5, -12],
	] as const)('rounds an up dot of %f to %i', (scaledDot, expected) => {
		const pitch = (Math.acos(scaledDot / 100) * 180) / Math.PI
		expect(simpleTelemetryVelocity(0, 0, { x: pitch, y: 0, z: 0 }).upDot).toBe(expected)
	})

	test('keeps negative global and local components and floors their signals', () => {
		const result = simpleTelemetryVelocity(36, 270, { x: 0, y: 0, z: 0 })
		expect(result.global).toEqual({ x: -36, y: 0, z: 0 })
		expect(Math.floor(result.local.x * 100)).toBe(-3600)
		expect(result.compass).toBe(27000)
		expect(result.drift).toBe(27000)
	})

	test('uses projected forward direction for heading and drift, including upside down', () => {
		const result = simpleTelemetryVelocity(10, 0, { x: 180, y: 0, z: 0 })
		expect(result.heading).toBe(18000)
		expect(result.drift).toBe(18000)
		expect(result.compass).toBe(0)
		const vertical = simpleTelemetryVelocity(10, 90, { x: 90, y: 30, z: 0 })
		expect(vertical.heading).toBe(0)
		expect(vertical.drift).toBe(0)
		expect(vertical.compass).toBe(12000)
	})

	test('reports zero velocity and drift while stopped', () => {
		const result = simpleTelemetryVelocity(0, 23, { x: 50, y: 70, z: 90 })
		expect(result.global).toEqual({ x: 0, y: 0, z: 0 })
		expect(result.local).toEqual({ x: 0, y: 0, z: 0 })
		expect(result.compass).toBe(0)
		expect(result.drift).toBe(0)
	})

	test.each([
		[12.345, 0, 1234],
		[359.625, 0, 35962],
		[359.625, 1, 62],
		[0, 0.01, 1],
	] as const)('retains fractional direction %f and yaw %f', (drift, yaw, compass) => {
		expect(simpleTelemetryVelocity(10, drift, { x: 0, y: yaw, z: 0 }).compass).toBe(compass)
	})

	test('preserves fractional pointer angles across the 0/360 boundary', () => {
		for (const [pointerAngle, yaw, expected] of [
			[12.345, 0, 12.345],
			[0.125, 0.5, 359.625],
			[359.875, 359.5, 0.375],
		] as const) {
			const angle = (pointerAngle * Math.PI) / 180
			expect(velocityDriftFromPointer(Math.sin(angle), -Math.cos(angle), yaw)).toBeCloseTo(
				expected,
				10,
			)
		}
	})
})
