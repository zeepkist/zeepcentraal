import { addTransition } from '../utils/addTransition'
import { distance } from '../utils/distance'
import { SPEED_CAP_KMH, TURN_DEADZONE } from './constants'
import { INPUT_DEVICES, InputDevice } from './enums'
import { assertGhostFrameCount } from './limits'
import { emptySurfaceValues, type KnownSurface, normalizeSurface } from './surfaces'
import type { GhostFrame, GhostStatisticValues, Vector2, Vector3 } from './types'

export function emptyGhostStatistics(
	frameCount: number | null = null,
	ghostVersion: number | null = null,
): GhostStatisticValues {
	return {
		ghostVersion,
		hasInputData: false,
		hasAirData: false,
		hasWheelData: false,
		hasSlipData: false,
		hasStateData: false,
		hasSurfaceData: false,
		hasVelocityData: false,
		hasRagdollData: false,
		frameCount,
		time: null,
		distance: null,
		distanceInAir: null,
		distanceOnGround: null,
		distanceOn1Wheel: null,
		distanceOn2Wheels: null,
		distanceOn3Wheels: null,
		distanceOn4Wheels: null,
		timeInAir: null,
		timeOnGround: null,
		timeOn1Wheel: null,
		timeOn2Wheels: null,
		timeOn3Wheels: null,
		timeOn4Wheels: null,
		averageSpeed: null,
		maxSpeed: null,
		armsUpCount: null,
		armsUpTime: null,
		brakeCount: null,
		brakeTime: null,
		turnLeftCount: null,
		turnLeftTime: null,
		turnRightCount: null,
		turnRightTime: null,
		hornCount: null,
		hornTime: null,
		distanceSlipping: null,
		distanceParaglider: null,
		distanceOffroadWheels: null,
		distanceSoapWheels: null,
		distanceOnMonorail: null,
		distanceParked: null,
		distanceRagdoll: null,
		timeSlipping: null,
		timeParaglider: null,
		timeOffroadWheels: null,
		timeSoapWheels: null,
		timeOnMonorail: null,
		timeParked: null,
		deviceType: null,
		percentFirstPerson: null,
		percentInputKeyboard: null,
		percentInputController: null,
		percentInputWheel: null,
		percentInputOther: null,
		afk: null,
		timeRagdoll: null,
		distanceOnUnknown: null,
		timeOnUnknown: null,
		distanceOnTarmac: null,
		distanceOnGrass: null,
		distanceOnSand: null,
		distanceOnSoap: null,
		distanceOnWood: null,
		distanceOnMud: null,
		distanceOnIce1: null,
		distanceOnIce2: null,
		distanceOnIce3: null,
		timeOnTarmac: null,
		timeOnGrass: null,
		timeOnSand: null,
		timeOnSoap: null,
		timeOnWood: null,
		timeOnMud: null,
		timeOnIce1: null,
		timeOnIce2: null,
		timeOnIce3: null,
		averageVelocity: null,
		maxVelocity: null,
		averageAngularVelocity: null,
		maxAngularVelocity: null,
		averageGforce: null,
		maxGforce: null,
		timeAnyDriverInput: null,
		driverInputTransitionCount: null,
	}
}

export function calculateGhostStatistics(
	frames: GhostFrame[],
	ghostVersion: number | null = null,
): GhostStatisticValues {
	return calculateGhostStatisticsFromIterable(frames, ghostVersion)
}

export function calculateGhostStatisticsFromIterable(
	frames: Iterable<GhostFrame>,
	ghostVersion: number | null = null,
	deviceType: InputDevice | null = null,
): GhostStatisticValues {
	let totalDistance = 0
	let distanceInAir = 0
	let distanceOnGround = 0
	const distanceOnWheels: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
	let distanceSlipping = 0
	let distanceParaglider = 0
	let distanceOffroadWheels = 0
	let distanceSoapWheels = 0
	let distanceOnMonorail = 0
	let distanceParked = 0
	let distanceRagdoll = 0
	let distanceOnUnknown = 0
	let timeOnUnknown = 0
	const surfaceDistance = emptySurfaceValues()
	const surfaceTime = emptySurfaceValues()

	let speedTime = 0
	let speedWeighted = 0
	let maxSpeed: number | null = null
	let velocityTime = 0
	let velocityWeighted = 0
	let maxVelocity: number | null = null
	let angularVelocityTime = 0
	let angularVelocityWeighted = 0
	let maxAngularVelocity: number | null = null
	let gforceTime = 0
	let gforceWeighted = 0
	let maxGforce: number | null = null

	let armsUpCount = 0
	let armsUpTime = 0
	let brakeCount = 0
	let brakeTime = 0
	let turnLeftCount = 0
	let turnLeftTime = 0
	let turnRightCount = 0
	let turnRightTime = 0
	let hornCount = 0
	let hornTime = 0
	let timeAnyDriverInput = 0
	let timeInAir = 0
	let timeOnGround = 0
	const timeOnWheels: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
	let timeSlipping = 0
	let timeParaglider = 0
	let timeOffroadWheels = 0
	let timeSoapWheels = 0
	let timeOnMonorail = 0
	let timeParked = 0
	let timeRagdoll = 0
	const hasDrivingData = ghostVersion !== null && ghostVersion >= 9
	let cameraKnown = hasDrivingData
	let drivingKnown = hasDrivingData
	const weights = INPUT_DEVICES.map(() => 0)
	let activeTime = 0
	let drivingTime = 0
	let firstPersonTime = 0

	let hasInputStats = false
	let hasHornStats = false
	let hasStateStats = false
	let hasAirStats = false
	let hasWheelStats = false
	let hasSlipStats = ghostVersion !== null && ghostVersion >= 6
	let hasSurfaceStats = ghostVersion !== null && ghostVersion >= 6
	let hasParkingStats = false
	let hasMonorailStats = false
	let hasRagdollStats = ghostVersion !== null && ghostVersion >= 6
	let hasVelocityStats = false
	let frameCount = 0
	let previous: GhostFrame | undefined

	for (const frame of frames) {
		frameCount++
		assertGhostFrameCount(frameCount)
		if (!Number.isFinite(frame.time) || !isFiniteVector3(frame.position)) {
			throw new Error('Invalid ghost frame')
		}

		hasInputStats ||=
			typeof frame.steering === 'number' ||
			typeof frame.armsUp === 'boolean' ||
			typeof frame.braking === 'boolean'
		hasHornStats ||= typeof frame.horn === 'boolean'
		hasStateStats ||= hasFrameState(frame)
		hasAirStats ||= typeof frame.groundedWheelState === 'number'
		hasWheelStats ||= typeof frame.groundedWheelState === 'number'
		hasSlipStats ||= typeof frame.slippingWheelState === 'number'
		hasSurfaceStats ||= Boolean(frame.surface || frame.surfaces?.length)
		hasParkingStats ||= typeof frame.parkingBlock === 'boolean'
		hasMonorailStats ||= typeof frame.monorail === 'boolean'
		hasRagdollStats ||= typeof frame.ragdoll === 'boolean'
		hasVelocityStats ||=
			frame.localVelocity !== undefined ||
			frame.localAngularVelocity !== undefined ||
			frame.localGForce !== undefined

		if (typeof frame.speed === 'number' && Number.isFinite(frame.speed)) {
			maxSpeed = maxValue(maxSpeed, Math.min(frame.speed, SPEED_CAP_KMH))
		}
		if (frame.localVelocity) {
			const velocity = magnitude3(frame.localVelocity)
			if (Number.isFinite(velocity)) maxVelocity = maxValue(maxVelocity, velocity)
		}
		if (frame.localAngularVelocity) {
			const angularVelocity = magnitude3(frame.localAngularVelocity)
			if (Number.isFinite(angularVelocity)) {
				maxAngularVelocity = maxValue(maxAngularVelocity, angularVelocity)
			}
		}
		if (frame.localGForce) {
			const gforce = magnitude2(frame.localGForce)
			if (Number.isFinite(gforce)) maxGforce = maxValue(maxGforce, gforce)
		}

		armsUpCount = addTransition(frame.armsUp, previous?.armsUp, armsUpCount)
		brakeCount = addTransition(frame.braking, previous?.braking, brakeCount)
		hornCount = addTransition(frame.horn, previous?.horn, hornCount)

		const turnLeft = typeof frame.steering === 'number' && frame.steering < -TURN_DEADZONE
		const wasTurnLeft =
			typeof previous?.steering === 'number' && previous.steering < -TURN_DEADZONE
		const turnRight = typeof frame.steering === 'number' && frame.steering > TURN_DEADZONE
		const wasTurnRight =
			typeof previous?.steering === 'number' && previous.steering > TURN_DEADZONE
		turnLeftCount = addTransition(turnLeft, wasTurnLeft, turnLeftCount)
		turnRightCount = addTransition(turnRight, wasTurnRight, turnRightCount)

		// Initial state applies from race start, even with a late first sample.
		const dt = frame.time - (previous?.time ?? 0)
		if (drivingKnown) {
			const state = previous ?? frame
			if (!Number.isFinite(dt) || dt < 0 || (dt > 0 && state.ragdoll === undefined))
				drivingKnown = false
			else if (dt > 0 && !state.ragdoll) {
				drivingTime += dt
				if (state.cameraType === 1) firstPersonTime += dt
				else if (state.cameraType !== 0) cameraKnown = false
				const mask = state.deviceType
				if (mask) {
					activeTime += dt
					const share = dt / countBits(mask)
					for (const [i, flag] of INPUT_DEVICES.entries()) {
						if (mask & flag) weights[i] = (weights[i] ?? 0) + share
					}
				}
			}
		}
		if (!previous) {
			previous = frame
			continue
		}
		if (!Number.isFinite(dt) || dt <= 0) {
			previous = frame
			continue
		}

		const segmentDistance = distance(previous.position, frame.position)
		const impliedSpeed = (segmentDistance / dt) * 3.6
		const validSegment =
			Number.isFinite(segmentDistance) &&
			Number.isFinite(impliedSpeed) &&
			impliedSpeed <= SPEED_CAP_KMH

		const surfaces = getFrameSurfaces(previous)
		const unknownSurface =
			ghostVersion !== null &&
			ghostVersion >= 7 &&
			(previous.groundedWheelState ?? 0) > 0 &&
			surfaces.length === 0
		if (validSegment) {
			totalDistance += segmentDistance
			if (previous.groundedWheelState === 0) {
				distanceInAir += segmentDistance
			} else if (typeof previous.groundedWheelState === 'number') {
				distanceOnGround += segmentDistance
			}
			const groundedWheels = countBits(previous.groundedWheelState)
			if (isWheelCount(groundedWheels)) {
				distanceOnWheels[groundedWheels] += segmentDistance
			}
			if ((previous.slippingWheelState ?? 0) !== 0) distanceSlipping += segmentDistance
			if (previous.paraglider) distanceParaglider += segmentDistance
			if (previous.offroad) distanceOffroadWheels += segmentDistance
			if (previous.soap) distanceSoapWheels += segmentDistance
			if (previous.monorail) distanceOnMonorail += segmentDistance
			if (previous.parkingBlock) distanceParked += segmentDistance
			addSegmentToSurfaces(surfaceDistance, surfaces, segmentDistance)
			if (unknownSurface) distanceOnUnknown += segmentDistance
		}
		if (previous.ragdoll) {
			const ragdollDistance = distance(
				previous.ragdollPosition ?? previous.position,
				frame.ragdollPosition ?? frame.position,
			)
			const ragdollSpeed = (ragdollDistance / dt) * 3.6
			if (
				Number.isFinite(ragdollDistance) &&
				Number.isFinite(ragdollSpeed) &&
				ragdollSpeed <= SPEED_CAP_KMH
			) {
				distanceRagdoll += ragdollDistance
			}
		}

		const speed = typeof previous.speed === 'number' ? previous.speed : impliedSpeed
		if (Number.isFinite(speed)) {
			speedTime += dt
			speedWeighted += Math.min(speed, SPEED_CAP_KMH) * dt
			maxSpeed = maxValue(maxSpeed, Math.min(speed, SPEED_CAP_KMH))
		}

		if (previous.localVelocity) {
			const velocity = magnitude3(previous.localVelocity)
			if (Number.isFinite(velocity)) {
				velocityTime += dt
				velocityWeighted += velocity * dt
				maxVelocity = maxValue(maxVelocity, velocity)
			}
		}
		if (previous.localAngularVelocity) {
			const angularVelocity = magnitude3(previous.localAngularVelocity)
			if (Number.isFinite(angularVelocity)) {
				angularVelocityTime += dt
				angularVelocityWeighted += angularVelocity * dt
				maxAngularVelocity = maxValue(maxAngularVelocity, angularVelocity)
			}
		}
		if (previous.localGForce) {
			const gforce = magnitude2(previous.localGForce)
			if (Number.isFinite(gforce)) {
				gforceTime += dt
				gforceWeighted += gforce * dt
				maxGforce = maxValue(maxGforce, gforce)
			}
		}

		if (previous.armsUp) armsUpTime += dt
		if (previous.braking) brakeTime += dt
		if (previous.horn) hornTime += dt
		if (hasAnyDriverInput(previous)) timeAnyDriverInput += dt
		if (typeof previous.steering === 'number' && previous.steering < -TURN_DEADZONE)
			turnLeftTime += dt
		if (typeof previous.steering === 'number' && previous.steering > TURN_DEADZONE)
			turnRightTime += dt
		if (previous.groundedWheelState === 0) {
			timeInAir += dt
		} else if (typeof previous.groundedWheelState === 'number') {
			timeOnGround += dt
		}
		const groundedWheels = countBits(previous.groundedWheelState)
		if (isWheelCount(groundedWheels)) {
			timeOnWheels[groundedWheels] += dt
		}
		if ((previous.slippingWheelState ?? 0) !== 0) timeSlipping += dt
		if (previous.paraglider) timeParaglider += dt
		if (previous.offroad) timeOffroadWheels += dt
		if (previous.soap) timeSoapWheels += dt
		if (previous.monorail) timeOnMonorail += dt
		if (previous.parkingBlock) timeParked += dt
		if (previous.ragdoll) timeRagdoll += dt
		addSegmentToSurfaces(surfaceTime, surfaces, dt)
		if (unknownSurface) timeOnUnknown += dt
		previous = frame
	}

	if (frameCount === 0) return emptyGhostStatistics(0, ghostVersion)

	const duration = previous?.time
	return {
		ghostVersion,
		hasInputData: hasInputStats,
		hasAirData: hasAirStats,
		hasWheelData: hasWheelStats,
		hasSlipData: hasSlipStats,
		hasStateData: hasStateStats,
		hasSurfaceData: hasSurfaceStats,
		hasVelocityData: hasVelocityStats,
		hasRagdollData: hasRagdollStats,
		frameCount,
		time: typeof duration === 'number' && Number.isFinite(duration) ? duration : null,
		distance: totalDistance,
		distanceInAir: hasAirStats ? distanceInAir : null,
		distanceOnGround: hasAirStats ? distanceOnGround : null,
		distanceOn1Wheel: hasWheelStats ? distanceOnWheels[1] : null,
		distanceOn2Wheels: hasWheelStats ? distanceOnWheels[2] : null,
		distanceOn3Wheels: hasWheelStats ? distanceOnWheels[3] : null,
		distanceOn4Wheels: hasWheelStats ? distanceOnWheels[4] : null,
		timeInAir: hasAirStats ? timeInAir : null,
		timeOnGround: hasAirStats ? timeOnGround : null,
		timeOn1Wheel: hasWheelStats ? timeOnWheels[1] : null,
		timeOn2Wheels: hasWheelStats ? timeOnWheels[2] : null,
		timeOn3Wheels: hasWheelStats ? timeOnWheels[3] : null,
		timeOn4Wheels: hasWheelStats ? timeOnWheels[4] : null,
		averageSpeed: speedTime > 0 ? speedWeighted / speedTime : null,
		maxSpeed,
		armsUpCount: hasInputStats ? armsUpCount : null,
		armsUpTime: hasInputStats ? armsUpTime : null,
		brakeCount: hasInputStats ? brakeCount : null,
		brakeTime: hasInputStats ? brakeTime : null,
		turnLeftCount: hasInputStats ? turnLeftCount : null,
		turnLeftTime: hasInputStats ? turnLeftTime : null,
		turnRightCount: hasInputStats ? turnRightCount : null,
		turnRightTime: hasInputStats ? turnRightTime : null,
		hornCount: hasHornStats ? hornCount : null,
		hornTime: hasHornStats ? hornTime : null,
		distanceSlipping: hasSlipStats ? distanceSlipping : null,
		distanceParaglider: hasStateStats ? distanceParaglider : null,
		distanceOffroadWheels: hasStateStats ? distanceOffroadWheels : null,
		distanceSoapWheels: hasStateStats ? distanceSoapWheels : null,
		distanceOnMonorail: hasMonorailStats ? distanceOnMonorail : null,
		distanceParked: hasParkingStats ? distanceParked : null,
		distanceRagdoll: hasRagdollStats ? distanceRagdoll : null,
		timeSlipping: hasSlipStats ? timeSlipping : null,
		timeParaglider: hasStateStats ? timeParaglider : null,
		timeOffroadWheels: hasStateStats ? timeOffroadWheels : null,
		timeSoapWheels: hasStateStats ? timeSoapWheels : null,
		timeOnMonorail: hasMonorailStats ? timeOnMonorail : null,
		timeParked: hasParkingStats ? timeParked : null,
		deviceType: hasDrivingData ? deviceType : null,
		...inputShares(weights, activeTime, drivingKnown && drivingTime > 0 ? deviceType : null),
		percentFirstPerson:
			drivingKnown && cameraKnown && drivingTime > 0
				? (Math.round((firstPersonTime / drivingTime) * 10000) / 10000).toFixed(4)
				: null,
		timeRagdoll: hasRagdollStats ? timeRagdoll : null,
		distanceOnUnknown:
			ghostVersion !== null && ghostVersion >= 7 && hasAirStats ? distanceOnUnknown : null,
		timeOnUnknown:
			ghostVersion !== null && ghostVersion >= 7 && hasAirStats ? timeOnUnknown : null,
		distanceOnTarmac: hasSurfaceStats ? surfaceDistance.tarmac : null,
		distanceOnGrass: hasSurfaceStats ? surfaceDistance.grass : null,
		distanceOnSand: hasSurfaceStats ? surfaceDistance.sand : null,
		distanceOnSoap: hasSurfaceStats ? surfaceDistance.soap : null,
		distanceOnWood: hasSurfaceStats ? surfaceDistance.wood : null,
		distanceOnMud: hasSurfaceStats ? surfaceDistance.mud : null,
		distanceOnIce1: hasSurfaceStats ? surfaceDistance.ice1 : null,
		distanceOnIce2: hasSurfaceStats ? surfaceDistance.ice2 : null,
		distanceOnIce3: hasSurfaceStats ? surfaceDistance.ice3 : null,
		timeOnTarmac: hasSurfaceStats ? surfaceTime.tarmac : null,
		timeOnGrass: hasSurfaceStats ? surfaceTime.grass : null,
		timeOnSand: hasSurfaceStats ? surfaceTime.sand : null,
		timeOnSoap: hasSurfaceStats ? surfaceTime.soap : null,
		timeOnWood: hasSurfaceStats ? surfaceTime.wood : null,
		timeOnMud: hasSurfaceStats ? surfaceTime.mud : null,
		timeOnIce1: hasSurfaceStats ? surfaceTime.ice1 : null,
		timeOnIce2: hasSurfaceStats ? surfaceTime.ice2 : null,
		timeOnIce3: hasSurfaceStats ? surfaceTime.ice3 : null,
		averageVelocity: velocityTime > 0 ? velocityWeighted / velocityTime : null,
		maxVelocity,
		averageAngularVelocity:
			angularVelocityTime > 0 ? angularVelocityWeighted / angularVelocityTime : null,
		maxAngularVelocity,
		averageGforce: gforceTime > 0 ? gforceWeighted / gforceTime : null,
		maxGforce,
		timeAnyDriverInput: hasInputStats ? timeAnyDriverInput : null,
		driverInputTransitionCount: hasInputStats
			? armsUpCount + brakeCount + turnLeftCount + turnRightCount
			: null,
	}
}

function hasAnyDriverInput(frame: GhostFrame): boolean {
	return (
		frame.armsUp === true ||
		frame.braking === true ||
		(typeof frame.steering === 'number' && Math.abs(frame.steering) > TURN_DEADZONE)
	)
}

function isWheelCount(value: number): value is 1 | 2 | 3 | 4 {
	return value === 1 || value === 2 || value === 3 || value === 4
}

function getFrameSurfaces(frame: GhostFrame): KnownSurface[] {
	if (frame.surfaces?.length) return frame.surfaces
	if (frame.surface) return [normalizeSurface(frame.surface)]
	return []
}

function addSegmentToSurfaces(
	target: Record<KnownSurface, number>,
	surfaces: KnownSurface[],
	value: number,
) {
	if (surfaces.length === 0) return
	const splitValue = value / surfaces.length
	for (const surface of surfaces) {
		target[surface] += splitValue
	}
}

function hasFrameState(frame: GhostFrame): boolean {
	return (
		typeof frame.soap === 'boolean' ||
		typeof frame.offroad === 'boolean' ||
		typeof frame.paraglider === 'boolean'
	)
}

function inputShares(weights: number[], active: number, mask: InputDevice | null) {
	// Early V9 only provides a run mask. A nonzero mask gives no durations.
	const known = mask !== null && (mask === InputDevice.None) === (active === 0)
	const exact = weights.map((weight) => (active ? (weight / active) * 10000 : 0))
	const units = exact.map(Math.floor)

	if (active > 0) {
		const remaining = 10000 - units.reduce((sum, value) => sum + value, 0)
		const order = exact
			.map((value, index) => ({ index, remainder: value % 1 }))
			.sort((a, b) => b.remainder - a.remainder)
		for (const { index } of order.slice(0, remaining)) units[index] = (units[index] ?? 0) + 1
	}

	const share = (flag: InputDevice) =>
		known ? ((units[INPUT_DEVICES.indexOf(flag)] ?? 0) / 10000).toFixed(4) : null

	return {
		percentInputKeyboard: share(InputDevice.Keyboard),
		percentInputController: share(InputDevice.Controller),
		percentInputWheel: share(InputDevice.SteeringWheel),
		percentInputOther: share(InputDevice.Other),
		afk: known ? active === 0 : null,
	}
}

function countBits(value: number | undefined): number {
	if (typeof value !== 'number') return 0
	let count = 0
	let remaining = value
	while (remaining > 0) {
		count += remaining & 1
		remaining >>= 1
	}
	return count
}

function maxValue(current: number | null, value: number): number {
	return current === null ? value : Math.max(current, value)
}

function magnitude3(value: Vector3): number {
	return Math.sqrt(value.x * value.x + value.y * value.y + value.z * value.z)
}

function magnitude2(value: Vector2): number {
	return Math.sqrt(value.x * value.x + value.y * value.y)
}

function isFiniteVector3(value: Vector3): boolean {
	return Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.z)
}
