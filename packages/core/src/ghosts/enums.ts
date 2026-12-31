export enum InputDevice {
	None = 0,
	Keyboard = 1 << 0,
	Controller = 1 << 1,
	SteeringWheel = 1 << 2,
	Other = 1 << 3,
	All = Keyboard | Controller | SteeringWheel | Other,
}

// Match Rust DEVICES order for ties when rounding input shares.
export const INPUT_DEVICES: readonly InputDevice[] = Object.freeze([
	InputDevice.Keyboard,
	InputDevice.Controller,
	InputDevice.SteeringWheel,
	InputDevice.Other,
])

export const InputFlags = {
	None: 0,
	ArmsUp: 1 << 0,
	Braking: 1 << 1,
	Horn: 1 << 2,
} as const

export const SoapboxFlags = {
	None: 0,
	Soap: 1 << 0,
	Offroad: 1 << 1,
	Paraglider: 1 << 2,
	FrontLeft: 1 << 3,
	FrontRight: 1 << 4,
	RearLeft: 1 << 5,
	RearRight: 1 << 6,
} as const

export const WheelFlags = {
	HasNone: 0,
	HasFrontLeft: 1 << 0,
	HasFrontRight: 1 << 1,
	HasRearLeft: 1 << 2,
	HasRearRight: 1 << 3,
	HasFront: (1 << 0) | (1 << 1),
	HasRear: (1 << 2) | (1 << 3),
	HasAll: (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3),
} as const

export const GroundedWheelState = WheelFlags
export const SlippingWheelState = WheelFlags

export const V6SurfaceState = {
	None: 0,
	Tarmac: 1 << 0,
	Grass: 1 << 1,
	Sand: 1 << 2,
	Snow: 1 << 3,
	Ice: 1 << 4,
	Soap: 1 << 5,
	Metal: 1 << 6,
	Wood: 1 << 7,
	Mud: 1 << 8,
	Flesh: 1 << 9,
} as const

export const MaterialPhysicsState = {
	None: 0,
	Tarmac: 1 << 0,
	Grass: 1 << 1,
	Sand: 1 << 2,
	Soap: 1 << 3,
	Wood: 1 << 4,
	Mud: 1 << 5,
	Ice1: 1 << 6,
	Ice2: 1 << 7,
	Ice3: 1 << 8,
} as const

export type BitwiseEnumValue = number
