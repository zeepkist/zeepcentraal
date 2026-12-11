export type SensorPosition = { dx: number; dz: number }
export type SensorTransform = SensorPosition & { ry: number }

function clean(value: number, scale: number): number {
	return Math.abs(value) <= Math.max(1, scale) * 1e-12 ? 0 : value
}

export function distanceSensor(object: SensorPosition, sensor: SensorTransform, global: boolean) {
	const x = object.dx - sensor.dx
	const z = object.dz - sensor.dz
	const direct = Math.hypot(x, z)
	const angle = global ? 0 : (sensor.ry * Math.PI) / 180
	const cosine = Math.cos(angle)
	const sine = Math.sin(angle)
	return {
		direct,
		dX: clean(x * cosine - z * sine, direct),
		dZ: clean(x * sine + z * cosine, direct),
	}
}

// Unity's Mathf.RoundToInt rounds midpoint values to the nearest even integer.
export function sensorSignal(value: number): number {
	const scaled = Math.fround(Math.fround(value) * 10_000)
	const lower = Math.floor(scaled)
	const rounded =
		scaled - lower === 0.5 ? (lower % 2 === 0 ? lower : lower + 1) : Math.round(scaled)
	return rounded === 0 ? 0 : rounded
}

export function dimensionFits(length: number, textWidth: number): boolean {
	return length >= textWidth + 18
}

export function dimensionOffset(
	start: { x: number; y: number },
	end: { x: number; y: number },
	offset: { x: number; y: number },
	width: number,
	height: number,
) {
	const overflow = (direction: number) =>
		[start, end].reduce((sum, point) => {
			const x = point.x + offset.x * direction
			const y = point.y + offset.y * direction
			return sum + Math.max(0, -x, x - width) + Math.max(0, -y, y - height)
		}, 0)
	const direction = overflow(-1) < overflow(1) ? -1 : 1
	return { x: offset.x * direction, y: offset.y * direction }
}
