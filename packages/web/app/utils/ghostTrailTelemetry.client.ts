import { Color } from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'

import type { GhostPlaybackFrame, GhostVector3 } from '../types/ghost'
import { rebaseGhostPosition, resolveGhostDisplayPosition } from './ghostScene'

export const trailColours = {
	gaining: '#34d399',
	losing: '#a78bfa',
	armsUp: '#f59e0b',
	braking: '#f43f5e',
}

export function telemetryTrail(
	frames: readonly GhostPlaybackFrame[],
	sampleTimes: readonly number[],
	origin: GhostVector3,
) {
	const positions: number[] = []
	const colours: number[] = []
	const samples = new Set(sampleTimes)
	const gaining = new Color(trailColours.gaining)
	const losing = new Color(trailColours.losing)
	const arms = new Color(trailColours.armsUp)
	const brake = new Color(trailColours.braking)
	const point = (frame: GhostPlaybackFrame) =>
		rebaseGhostPosition(resolveGhostDisplayPosition(frame), origin)
	let start = frames[0]
	if (!start) return null
	let a = point(start)
	let rightX = 1,
		rightZ = 0
	let trend = 0
	let low = 0,
		high = 0
	for (const [i, frame] of frames.entries()) {
		// Compare nearby samples to smooth quantised speed readings.
		while (low < i && frames[low]!.time < frame.time - 0.12) low++
		while (high < frames.length - 1 && frames[high]!.time < frame.time + 0.12) high++
		const change = (frames[high]?.speed ?? NaN) - (frames[low]?.speed ?? NaN)
		const next = Number.isFinite(frame.speed) && Number.isFinite(change) ? Math.sign(change) : 0
		if (!i) {
			trend = next
			continue
		}
		// Keep every transition, even when the normal trail omits a short tap.
		if (
			i !== frames.length - 1 &&
			!samples.has(frame.time) &&
			trend === next &&
			frame.armsUp === start.armsUp &&
			frame.braking === start.braking
		)
			continue
		const b = point(frame)
		const dx = b.x - a.x,
			dz = b.z - a.z
		const length = Math.hypot(dx, dz)
		if (length > 0.001) {
			rightX = -dz / length
			rightZ = dx / length
		}
		const stripe = (offset: number, color: Color) => {
			positions.push(
				a.x + offset * rightX,
				a.y + 0.13,
				a.z + offset * rightZ,
				b.x + offset * rightX,
				b.y + 0.13,
				b.z + offset * rightZ,
			)
			colours.push(color.r, color.g, color.b, color.r, color.g, color.b)
		}
		if (length > 0.001 || Math.abs(b.y - a.y) > 0.001) {
			if (trend) stripe(0.48, trend > 0 ? gaining : losing)
			if (start.armsUp) stripe(-0.48, arms)
			if (start.braking) stripe(-0.94, brake)
		}
		trend = next
		start = frame
		a = b
	}
	if (!positions.length) return null
	const geometry = new LineSegmentsGeometry().setPositions(positions).setColors(colours)
	const material = new LineMaterial({
		linewidth: 3,
		vertexColors: true,
		transparent: true,
		opacity: 0.95,
		depthWrite: false,
	})
	return new LineSegments2(geometry, material)
}
