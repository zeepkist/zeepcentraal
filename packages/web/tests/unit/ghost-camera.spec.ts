import { PerspectiveCamera, Vector3 } from 'three'
import { expect, it } from 'vitest'

import { BroadcastCamera, followDirection } from '../../app/utils/ghostCamera.client'
import { telemetryTrail } from '../../app/utils/ghostTrailTelemetry.client'

const origin = { x: 0, y: 0, z: 0 }
const path = [0, 1, 2, 3].map((time) => ({ time, position: { ...origin, z: time } }))

it('weights heading through turns and follows legacy tracks without rotation', () => {
	expect(followDirection(path, 1).z).toBe(-1)
	const turn = path.map((frame) => ({
		...frame,
		orientation:
			frame.time === 0
				? { ...origin, w: 1 }
				: { ...origin, y: Math.SQRT1_2, w: Math.SQRT1_2 },
	}))
	const midway = followDirection(turn, 1)
	expect(midway.x).toBeGreaterThan(0)
	expect(midway.z).toBeLessThan(0)
	expect(followDirection(turn, 2).x).toBeCloseTo(1)
})

it.each([0.48, 1.78])('frames spread, elevation changes and seeks at aspect %s', (aspect) => {
	const camera = new PerspectiveCamera(50, aspect, 0.1, 5000)
	const rig = new BroadcastCamera()
	const target = new Vector3()
	rig.frame(camera, target, [new Vector3()], 0)
	const group = [new Vector3(90, 50, -62), new Vector3(-32, -50, -10), new Vector3(130, 13, 82)]
	for (const time of [0.04, 2, 0]) {
		rig.frame(camera, target, group, time)
		camera.updateMatrixWorld()
		for (const p of group) {
			const projected = p.clone().project(camera)
			expect(Math.abs(projected.x)).toBeLessThan(0.76)
			expect(Math.abs(projected.y)).toBeLessThan(0.76)
			expect(Math.abs(projected.z)).toBeLessThan(1)
		}
	}
})

it('keeps simultaneous single-frame inputs between trail samples and skips missing data', () => {
	expect(telemetryTrail(path, [0, 3], origin)).toBeNull()
	const line = telemetryTrail(
		path.map((frame) => ({ ...frame, armsUp: frame.time === 1, braking: frame.time === 1 })),
		[0, 3],
		origin,
	)
	const starts = line?.geometry.getAttribute('instanceStart')
	expect(starts?.count).toEqual(2)
	expect(starts?.getX(0)).not.toBe(starts?.getX(1))
	expect(starts?.getZ(0)).toEqual(-1)
	expect(line?.geometry.getAttribute('instanceEnd').getZ(1)).toEqual(-2)
})
it('distinguishes gains and losses on the speed stripe', () => {
	const line = telemetryTrail(
		path.map((frame) => ({ ...frame, speed: frame.time === 1 ? 10 : 5 })),
		[0, 3],
		origin,
	)
	const colors = line?.geometry.getAttribute('instanceColorStart')
	expect(colors?.count).toBe(2)
	expect(colors?.getX(0)).not.toEqual(colors?.getX(1))
})
