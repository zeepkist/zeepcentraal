type Vector3 = { x: number; y: number; z: number }

const radians = (degrees: number) => (degrees * Math.PI) / 180

function normalizeAngle(angle: number): number {
	const remainder = angle % 360
	return remainder < 0 ? remainder + 360 : remainder === 0 ? 0 : remainder
}

function clean(value: number, scale = 1): number {
	return Math.abs(value) <= Math.abs(scale) * 1e-12 ? 0 : value
}

function roundToEven(value: number): number {
	const lower = Math.floor(value)
	const fraction = value - lower
	if (fraction === 0.5) return lower % 2 === 0 ? lower : lower + 1
	return Math.round(value)
}

export function velocityDriftFromPointer(x: number, y: number, rotationY: number): number {
	return normalizeAngle((Math.atan2(x, -y) * 180) / Math.PI - rotationY)
}

type Telemetry = {
	local: Vector3
	global: Vector3
	compass: number
	heading: number
	drift: number
	upDot: number
}

// Speed is in km/h; drift is the SVG velocity angle relative to the displayed yaw.
export function simpleTelemetryVelocity(
	speed: number,
	drift: number,
	rotation: Vector3,
): Telemetry {
	const x = radians(-rotation.x)
	const y = radians(rotation.y)
	const z = radians(-rotation.z)
	const directionAngle = normalizeAngle(drift + rotation.y)
	const direction = radians(directionAngle)
	const global: Vector3 = {
		x: clean(speed * Math.sin(direction), speed),
		y: 0,
		z: clean(speed * Math.cos(direction), speed),
	}

	// Inverse Unity Euler rotation (Z-X-Y), applied to the horizontal velocity.
	const afterY: Vector3 = {
		x: global.x * Math.cos(y) - global.z * Math.sin(y),
		y: 0,
		z: global.x * Math.sin(y) + global.z * Math.cos(y),
	}
	const afterX: Vector3 = {
		x: 0,
		y: afterY.z * Math.sin(x),
		z: afterY.z * Math.cos(x),
	}
	const local: Vector3 = {
		x: clean(afterY.x * Math.cos(z) + afterX.y * Math.sin(z), speed),
		y: clean(-afterY.x * Math.sin(z) + afterX.y * Math.cos(z), speed),
		z: clean(afterX.z, speed),
	}
	const forwardX = clean(Math.sin(y) * Math.cos(x))
	const forwardZ = clean(Math.cos(y) * Math.cos(x))
	const heading =
		forwardX === 0 && forwardZ === 0
			? 0
			: normalizeAngle(rotation.y + (Math.cos(x) < 0 ? 180 : 0))
	const compass = speed === 0 ? 0 : directionAngle
	const driftAngle =
		speed === 0 || (forwardX === 0 && forwardZ === 0) ? 0 : normalizeAngle(compass - heading)

	return {
		local,
		global,
		compass: Math.floor(compass * 100),
		heading: Math.floor(heading * 100),
		drift: Math.floor(driftAngle * 100),
		upDot: roundToEven(clean(Math.cos(x) * Math.cos(z)) * 100),
	}
}
