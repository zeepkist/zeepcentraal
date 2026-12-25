import * as THREE from 'three'

import type { GhostPlaybackFrame } from '../types/ghost'
import { interpolateGhostFrame } from './ghostScene'

// Sample replay time so pauses, seeking and different frame rates give the same heading.
export function followDirection(frames: readonly GhostPlaybackFrame[], time: number) {
	const heading = new THREE.Vector3()
	const direction = new THREE.Vector3()
	const rotation = new THREE.Quaternion()
	for (const [lag, weight] of [
		[0, 5],
		[0.07, 4],
		[0.15, 3],
		[0.24, 2],
		[0.36, 1],
	] as const) {
		const frame = interpolateGhostFrame(frames, time - lag)
		const q = frame?.orientation
		if (!q || frame?.ragdoll) continue
		direction.set(0, 0, -1).applyQuaternion(rotation.set(-q.x, -q.y, q.z, q.w).normalize())
		heading.addScaledVector(direction, weight)
	}
	if (Math.hypot(heading.x, heading.z) < 0.001) {
		const before = interpolateGhostFrame(frames, time - 0.25)?.position
		const after = interpolateGhostFrame(frames, time + 0.05)?.position
		if (before && after) heading.set(after.x - before.x, after.y - before.y, before.z - after.z)
	}
	const horizontal = Math.hypot(heading.x, heading.z)
	if (horizontal < 0.001) return heading.set(0, 0, -1)
	heading.y = THREE.MathUtils.clamp(heading.y, -horizontal * 0.65, horizontal * 0.65)
	return heading.normalize()
}

export class BroadcastCamera {
	private time: number | null = null
	private distance = 0
	private center = new THREE.Vector3()
	private readonly back = new THREE.Vector3(1, 1.15, 0.72).normalize()
	private readonly right = new THREE.Vector3()
		.crossVectors(THREE.Object3D.DEFAULT_UP, this.back)
		.normalize()
	private readonly up = new THREE.Vector3().crossVectors(this.back, this.right)

	reset() {
		this.time = null
	}

	frame(
		camera: THREE.PerspectiveCamera,
		target: THREE.Vector3,
		points: THREE.Vector3[],
		time: number,
	) {
		if (!points.length) return
		const delta = this.time === null ? Infinity : time - this.time
		this.time = time
		const smooth = delta >= 0 && delta < 0.25
		const center = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3())
		this.center.lerp(center, smooth ? 1 - Math.exp(-delta * 9) : 1)
		target.copy(this.center)
		const vertical = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2)) * 0.75
		const horizontal = vertical * camera.aspect
		const offset = new THREE.Vector3()
		let distance = 16
		// Fit every car against both frustum axes, including depth relative to the group.
		for (const point of points) {
			offset.subVectors(point, target)
			const depth = offset.dot(this.back) + 2
			distance = Math.max(
				distance,
				depth + (Math.abs(offset.dot(this.right)) + 2) / horizontal,
				depth + (Math.abs(offset.dot(this.up)) + 3) / vertical,
			)
		}
		// Pull back immediately to keep outliers visible. Ease in as the pack closes.
		this.distance = smooth
			? Math.max(
					distance,
					THREE.MathUtils.lerp(this.distance, distance, 1 - Math.exp(-delta * 3)),
				)
			: distance
		camera.position.copy(target).addScaledVector(this.back, this.distance)
		camera.lookAt(target)
	}
}
