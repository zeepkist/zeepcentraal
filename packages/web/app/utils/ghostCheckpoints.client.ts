import * as THREE from 'three'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'

import type { ProtectedCheckpoint } from '../../shared/protectedMeshFormat'
import type { GhostVector3, LoadedPlaybackGhost } from '../types/ghost'
import {
	interpolateGhostFrame,
	rebaseGhostPosition,
	resolveGhostDisplayPosition,
} from './ghostScene'

export function crossingMarkers(ghosts: readonly LoadedPlaybackGhost[], origin: GhostVector3) {
	const markers: Array<{ position: GhostVector3; color: string }> = []
	for (const { record, ghost, identity } of ghosts) {
		const first = ghost.frames[0],
			last = ghost.frames.at(-1)
		if (!first || !last) continue
		for (const split of record.splits ?? []) {
			if (
				split === null ||
				!Number.isFinite(split) ||
				split <= 0 ||
				split < first.time ||
				split > last.time
			)
				continue
			const frame = interpolateGhostFrame(ghost.frames, split)
			if (frame)
				markers.push({
					position: rebaseGhostPosition(resolveGhostDisplayPosition(frame), origin),
					color: identity.bodyColor,
				})
		}
	}
	if (!markers.length) return null
	const mesh = new THREE.InstancedMesh(
		new THREE.SphereGeometry(0.36, 12, 8),
		new THREE.MeshBasicMaterial(),
		markers.length,
	)
	const matrix = new THREE.Matrix4(),
		color = new THREE.Color()
	for (const [index, { position, color: hex }] of markers.entries()) {
		mesh.setMatrixAt(index, matrix.makeTranslation(position.x, position.y, position.z))
		mesh.setColorAt(index, color.set(hex))
	}
	mesh.name = 'crossing-markers'
	return mesh
}

export function checkpointVolumes(groups: readonly ProtectedCheckpoint[], origin: GhostVector3) {
	const volumes = new THREE.Group()
	volumes.name = 'checkpoint-volumes'
	const offset = new THREE.Matrix4().makeTranslation(-origin.x, -origin.y, origin.z)
	for (const { vertices, matrices } of groups) {
		if (vertices.length < 4 || !matrices.length) continue
		const hull = new ConvexGeometry(vertices.map(([x, y, z]) => new THREE.Vector3(x, y, -z)))
		const material = new THREE.MeshBasicMaterial({
			color: 0x35e8ff,
			transparent: true,
			opacity: 0.23,
			depthWrite: false,
			side: THREE.DoubleSide,
		})
		const mesh = new THREE.InstancedMesh(hull, material, matrices.length)
		const matrix = new THREE.Matrix4()
		for (const [index, transform] of matrices.entries()) {
			matrix.fromArray(transform).premultiply(offset)
			// InstancedMesh cannot flip triangle winding per instance. Both faces render.
			mesh.setMatrixAt(index, matrix)
		}
		volumes.add(mesh)
	}
	return volumes
}
