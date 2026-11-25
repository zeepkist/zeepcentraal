import {
	type Graphic,
	type Graphic2DProps,
	type GraphicDefinition,
	graphic2dConstants,
	majorGridStep,
	maxGraduationIndex,
	type Vector2,
} from '~/utils/graphic2d.ts'

type MathComputation = (a: number, b: number) => number
type Math3Computation = (a: number, b: number, c: number) => number
type GraphicGetter = (a: number, b: number) => GraphicDefinition
type Graphic3Getter = (a: number, b: number, c: number) => GraphicDefinition
export type OperatorDefinition = {
	index: number
	label: string
	symbol: string
	execute: MathComputation
	graphic?: GraphicGetter
	aMeaning?: string
	bMeaning?: string
}
export type Operator3Definition = {
	index: number
	label: string
	symbol: string
	execute: Math3Computation
	graphic?: Graphic3Getter
	aMeaning?: string
	bMeaning?: string
	cMeaning?: string
}
const minInt64 = -9223372036854775808n,
	maxInt64 = 9223372036854775807n,
	scale = 10000

export function clamped(v: bigint): bigint {
	if (v < minInt64) {
		return minInt64
	}
	if (v > maxInt64) {
		return maxInt64
	}
	return v
}

function isValidNumber(v: number): boolean {
	return !Number.isNaN(v) && v !== Number.POSITIVE_INFINITY && v !== Number.NEGATIVE_INFINITY
}

function testAndReturn(
	v: number,
	test: (v: number) => boolean,
	clamp: boolean = true,
	floor: boolean = true,
) {
	if (!test(v)) {
		return 0
	}
	let r = v
	if (clamp) {
		r = Number(clamped(BigInt(Math.floor(v))))
	}
	if (floor) {
		r = Math.floor(r)
	}
	return r
}

function repeat(a: number, b: number) {
	return a - Math.floor(a / b) * b
}

function smooth(t: number) {
	return 3 * t ** 2 - 2 * t ** 3
}

export const singleOperand = [16, 17, 20, 21, 22, 23, 24, 25, 27],
	operandAScaled = [20, 21, 22, 23, 24, 25, 26, 27, 29],
	operandBScaled = [26, 29],
	outputScaled = [15, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
	operators: OperatorDefinition[] = [
		{
			index: 1,
			label: 'Addition',
			symbol: '+',
			execute: (a, b) => Number(BigInt.asIntN(64, BigInt(a + b))),
		},
		{
			index: 2,
			label: 'Subtraction',
			symbol: '−',
			execute: (a, b) => Number(BigInt.asIntN(64, BigInt(a - b))),
		},
		{
			index: 3,
			label: 'Multiplication',
			symbol: '×',
			execute: (a, b) => Number(clamped(BigInt(a) * BigInt(b))),
		},
		{
			index: 4,
			label: 'Division',
			symbol: '÷',
			execute: (a, b) => (b === 0 ? 0 : Math.floor(a / b)),
		},
		{ index: 5, label: 'Modulo', symbol: '%', execute: (a, b) => (b === 0 ? 0 : a % b) },
		{ index: 6, label: 'Less than', symbol: '<', execute: (a, b) => (a < b ? 1 : 0) },
		{ index: 7, label: 'Greater than', symbol: '>', execute: (a, b) => (a > b ? 1 : 0) },
		{ index: 8, label: 'Less than or equal', symbol: '≤', execute: (a, b) => (a <= b ? 1 : 0) },
		{
			index: 9,
			label: 'Greater than or equal',
			symbol: '≥',
			execute: (a, b) => (a >= b ? 1 : 0),
		},
		{ index: 10, label: 'Equal', symbol: '==', execute: (a, b) => (a === b ? 1 : 0) },
		{ index: 11, label: 'Not equal', symbol: '!=', execute: (a, b) => (a !== b ? 1 : 0) },
		{ index: 12, label: 'Minimum', symbol: 'Min', execute: (a, b) => Math.min(a, b) },
		{ index: 13, label: 'Maximum', symbol: 'Max', execute: (a, b) => Math.max(a, b) },
		{
			index: 14,
			label: 'Power',
			symbol: 'Pow',
			execute: (a, b) => testAndReturn(a ** b, isValidNumber),
		},
		{
			index: 15,
			label: 'Logarithm',
			symbol: 'Log',
			execute: (a, b) =>
				a <= 0 || b <= 0
					? 0
					: testAndReturn((scale * Math.log(a)) / Math.log(b), isValidNumber),
			graphic: (_, b) => ({
				minX: 0,
				maxX: scale / 10,
				minY: 0,
				maxY: scale * 10,
				point: (x) =>
					x <= 0 || b <= 0
						? 0
						: testAndReturn((scale * Math.log(x)) / Math.log(b), isValidNumber, false),
			}),
			bMeaning: 'logarithm base',
		},
		{
			index: 16,
			label: 'Absolute value',
			symbol: 'Abs',
			execute: (a, _) => Number(clamped(BigInt(Math.abs(a)))),
		},
		{
			index: 17,
			label: 'Sign',
			symbol: 'Sign',
			execute: (a, _) => Math.max(-1, Math.min(1, a)),
		},
		{
			index: 18,
			label: 'Repeat',
			symbol: 'Repeat',
			execute: (a, b) => (b === 0 ? 0 : Math.floor(repeat(a, b))),
			graphic: (_, b) => ({
				minX: b === 0 ? -50 : -2 * Math.abs(b),
				maxX: b === 0 ? 50 : 2 * Math.abs(b),
				minY: b === 0 ? 0 : Math.min(0, b),
				maxY: b === 0 ? 50 : Math.max(0, b),
				point: b === 0 ? () => 0 : (x) => Math.floor(repeat(x, b)),
			}),
			bMeaning: 'maximum value',
		},
		{
			index: 19,
			label: 'PingPong',
			symbol: 'PingPong',
			execute: (a, b) => {
				const b2 = Math.abs(b)
				return b === 0
					? 0
					: Math.sign(b) * Math.floor(b2 - Math.abs(repeat(a, 2 * b2) - b2))
			},
			graphic: (_, b) => ({
				minX: b === 0 ? -50 : -2 * Math.abs(b),
				maxX: b === 0 ? 50 : 2 * Math.abs(b),
				minY: b === 0 ? 0 : Math.min(0, b),
				maxY: b === 0 ? 50 : Math.max(0, b),
				point:
					b === 0
						? () => 0
						: (x) => {
								const b2 = Math.abs(b)
								return Math.floor(
									Math.sign(b) * (b2 - Math.abs(repeat(x, 2 * b2) - b2)),
								)
							},
			}),
			bMeaning: 'maximum value',
		},
		{
			index: 20,
			label: 'Sine',
			symbol: 'Sin',
			execute: (a, _) =>
				testAndReturn(Math.sin(a / scale) * scale, isValidNumber, true, true),
			graphic: () => ({
				minX: -scale * Math.PI,
				maxX: scale * Math.PI,
				minY: -scale,
				maxY: scale,
				point: (x) => Math.floor(Math.sin(x / scale) * scale),
			}),
			aMeaning: 'angle in radians',
		},
		{
			index: 21,
			label: 'Cosine',
			symbol: 'Cos',
			execute: (a, _) =>
				testAndReturn(Math.cos(a / scale) * scale, isValidNumber, true, true),
			graphic: () => ({
				minX: -scale * Math.PI,
				maxX: scale * Math.PI,
				minY: -scale,
				maxY: scale,
				point: (x) => Math.floor(Math.cos(x / scale) * scale),
			}),
			aMeaning: 'angle in radians',
		},
		{
			index: 22,
			label: 'Tangent',
			symbol: 'Tan',
			execute: (a, _) =>
				testAndReturn(Math.tan(a / scale) * scale, isValidNumber, true, true),
			graphic: () => ({
				minX: -scale * Math.PI,
				maxX: scale * Math.PI,
				minY: -scale * 10,
				maxY: scale * 10,
				point: (x) =>
					testAndReturn(Math.tan(x / scale) * scale, isValidNumber, false, true),
			}),
			aMeaning: 'angle in radians',
		},
		{
			index: 23,
			label: 'Arcsine',
			symbol: 'Asin',
			execute: (a, _) =>
				a < -scale || a > scale ? 0 : Math.floor(Math.asin(a / scale) * scale),
			graphic: () => ({
				minX: -scale,
				maxX: scale,
				minY: -scale * Math.PI,
				maxY: scale * Math.PI,
				point: (x) =>
					x < -scale || x > scale ? 0 : Math.floor(Math.asin(x / scale) * scale),
			}),
			aMeaning: 'coordinate',
		},
		{
			index: 24,
			label: 'Arccosine',
			symbol: 'Acos',
			execute: (a, _) =>
				a < -scale || a > scale ? 0 : Math.floor(Math.acos(a / scale) * scale),
			graphic: () => ({
				minX: -scale,
				maxX: scale,
				minY: -scale * Math.PI,
				maxY: scale * Math.PI,
				point: (x) =>
					x < -scale || x > scale ? 0 : Math.floor(Math.acos(x / scale) * scale),
			}),
			aMeaning: 'coordinate',
		},
		{
			index: 25,
			label: 'Arctangent',
			symbol: 'Atan',
			execute: (a, _) => (a === 0 ? 0 : Math.floor(Math.atan(a / scale) * scale)),
			graphic: () => ({
				minX: -scale * 10,
				maxX: scale * 10,
				minY: -scale * Math.PI,
				maxY: scale * Math.PI,
				point: (x) => (x === 0 ? 0 : Math.floor(Math.atan(x / scale) * scale)),
			}),
			aMeaning: 'coordinate',
		},
		{
			index: 26,
			label: 'Two-argument arctangent',
			symbol: 'Atan2',
			execute: (a, b) =>
				testAndReturn(Math.atan2(a / scale, b / scale) * scale, isValidNumber, true, true),
		},
		{
			index: 27,
			label: 'Square root',
			symbol: 'Sqrt',
			execute: (a, _) =>
				testAndReturn(Math.sqrt(a / scale) * scale, isValidNumber, true, true),
			graphic: () => ({
				minX: 0,
				maxX: 200000,
				minY: 0,
				maxY: 50000,
				point: (x) => (x <= 0 ? 0 : Math.floor(Math.sqrt(x / scale) * scale)),
			}),
		},
		{
			index: 28,
			label: 'Scaled division',
			symbol: '÷ ×10000',
			execute: (a, b) => (b === 0 ? 0 : Math.floor((a / b) * scale)),
		},
		{
			index: 29,
			label: 'Logarithm',
			symbol: "Log'",
			execute: (a, b) =>
				a <= 0 || b <= 0
					? 0
					: testAndReturn(
							(scale * Math.log(a / scale)) / Math.log(b / scale),
							isValidNumber,
						),
			graphic: (_, b) => ({
				minX: 0,
				maxX: scale * 100,
				minY: 0,
				maxY: scale * 10,
				point: (x) =>
					x <= 0 || b <= 0
						? 0
						: testAndReturn(
								(scale * Math.log(x / scale)) / Math.log(b / scale),
								isValidNumber,
								false,
							),
			}),
			bMeaning: 'logarithm base',
		},
	],
	operators3: Operator3Definition[] = [
		{
			index: 1,
			label: 'Linear interpolation (LERP)',
			symbol: 'lerp',
			execute: (a, b, c) => a + ((b - a) * Math.min(scale, Math.max(0, c))) / scale,
			graphic: (a, b, _) => ({
				minX: 0,
				maxX: scale,
				minY: a,
				maxY: b,
				point: (t) => a + ((b - a) * Math.min(scale, Math.max(0, t))) / scale,
			}),
			aMeaning: 'start value',
			bMeaning: 'end value',
			cMeaning: 'ratio between start and end value',
		},
		{
			index: 2,
			label: 'Smooth linear interpolation (Smooth LERP)',
			symbol: 'smoothlerp',
			execute: (a, b, c) =>
				Math.floor(a + (b - a) * smooth(Math.min(scale, Math.max(0, c)) / scale)),
			graphic: (a, b, _) => ({
				minX: 0,
				maxX: scale,
				minY: a,
				maxY: b,
				point: (t) =>
					Math.floor(a + (b - a) * smooth(Math.min(scale, Math.max(0, t)) / scale)),
			}),
			aMeaning: 'start value',
			bMeaning: 'end value',
			cMeaning: 'ratio between start and end value',
		},
	]
const operatorByIndex: Record<number, OperatorDefinition> = {}
operators.forEach((operator) => {
	operatorByIndex[operator.index] = operator
})
const operator3ByIndex: Record<number, Operator3Definition> = {}
operators3.forEach((operator) => {
	operator3ByIndex[operator.index] = operator
})

export function getOperator(i: number): OperatorDefinition | undefined {
	return operatorByIndex[i] ?? undefined
}

export function getOperator3(i: number): Operator3Definition | undefined {
	return operator3ByIndex[i] ?? undefined
}

function roundScale(s: number, minimum: number, innerSize: number, graduationStep: number) {
	if (!Number.isFinite(s)) return s
	const scale = Math.max(s, 1)
	const maxGraduations = Math.max(
		1,
		Math.min(maxGraduationIndex, Math.floor(innerSize / graduationStep)),
	)
	// Use a decimal unit large enough for every possible visible multiple.
	let quantum =
		10 **
		Math.max(
			0,
			Math.ceil(
				Math.floor(Math.log10(scale * graduationStep * maxGraduations)) -
					1 -
					Math.log10(graduationStep),
			),
		)
	const rounded = () =>
		Math.max(Math.round(scale / quantum), Math.ceil(minimum / quantum), 1) * quantum
	let result = rounded()
	while (result * graduationStep * maxGraduations >= quantum * graduationStep * 100) {
		quantum *= 10
		result = rounded()
	}
	return result
}

export function buildGraphic(graphic: GraphicDefinition, width: number, height: number): Graphic {
	const margin: Vector2 = { x: 10, y: 10 }
	const padding: Vector2 = { x: 20, y: 20 }
	const graduationMargin: Vector2 = { x: 60, y: 20 }
	const innerSize: Vector2 = { x: width - 2 * margin.x, y: height - 2 * margin.y }
	const graphicSize: Vector2 = { x: graphic.maxX - graphic.minX, y: graphic.maxY - graphic.minY }
	const hScale = roundScale(
		Math.max(
			graphicSize.x / (innerSize.x - 2 * padding.x),
			graphic.maxX / (innerSize.x - padding.x - graduationMargin.x),
		),
		Math.max(graphicSize.x / innerSize.x, graphic.maxX / (innerSize.x - graduationMargin.x)),
		innerSize.x,
		majorGridStep,
	)
	const vScale = roundScale(
		Math.max(
			graphicSize.y / (innerSize.y - 2 * padding.y),
			graphic.maxY / (innerSize.y - padding.y - graduationMargin.y),
		),
		Math.max(graphicSize.y / innerSize.y, graphic.maxY / (innerSize.y - graduationMargin.y)),
		innerSize.y,
		majorGridStep,
	)
	const hOffset = Math.max(
		graduationMargin.x - innerSize.x / 2,
		-(graphic.minX + graphic.maxX) / (2 * hScale),
	)
	const vOffset = Math.max(
		graduationMargin.y - innerSize.y / 2,
		-(graphic.minY + graphic.maxY) / (2 * vScale),
	)
	const props: Graphic2DProps = {
		width,
		height,
		showGraduations: true,
		hAxisLabel: graphic2dConstants.xLabel,
		hAxisColor: graphic2dConstants.xColor,
		vAxisLabel: graphic2dConstants.yLabel,
		vAxisColor: graphic2dConstants.yColor,
		centerColor: graphic2dConstants.zColor,
		hMargin: margin.x,
		vMargin: margin.y,
		hScale,
		vScale,
		hOffset,
		vOffset,
	}
	const start = margin.x
	const end = width - margin.x
	const items: string[] = []
	const center: Vector2 = { x: width / 2 + hOffset, y: height / 2 - vOffset }
	for (let i = start; i <= end; i++) {
		const x = (i - center.x) * hScale
		const y = graphic.point(x)
		const j = Math.floor(center.y - y / vScale)
		items.push(`M${i - 0.5} ${j - 0.5}h1v1h-1z`)
	}
	const point = (x: number) => {
		const v = graphic.point(x)
		return {
			x: Math.floor(x / hScale + center.x),
			y: Math.floor(center.y - v / vScale),
			value: { x, y: v },
			center,
		}
	}
	return {
		props,
		paths: [{ d: items.join(''), class: 'text-white' }],
		point,
		pointSvg: (h: number) => point(Math.round((h - center.x) * hScale)),
	}
}
