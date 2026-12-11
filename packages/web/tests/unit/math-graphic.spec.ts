import { describe, expect, test } from 'vitest'
import {
	GraduationBuilder,
	getBounds,
	getCenter,
	getGridBounds,
	majorGridStep,
} from '../../app/utils/graphic2d'
import { buildGraphic } from '../../app/utils/mathComputations'

describe('math graphic', () => {
	test('maps values and SVG coordinates consistently for a non-square graph', () => {
		const graphic = buildGraphic(
			{ minX: -100, maxX: 100, minY: -200, maxY: 200, point: (x) => x * 2 },
			400,
			200,
		)
		const point = graphic.point(25)
		expect(point.value).toEqual({ x: 25, y: 50 })
		const svgPoint = graphic.pointSvg(100)
		expect(svgPoint.x).toBe(100)
		expect(svgPoint.value.y).toBe(svgPoint.value.x * 2)
		expect(svgPoint.y).toBe(
			Math.floor(svgPoint.center.y - svgPoint.value.y / (graphic.props.vScale ?? 1)),
		)
		expect(graphic.props.width).toBe(400)
		expect(graphic.props.height).toBe(200)
	})

	test('rounds SVG input before computing the point and its coordinates', () => {
		const graphic = buildGraphic(
			{ minX: -100, maxX: 100, minY: -200, maxY: 200, point: (x) => x * 2 },
			400,
			200,
		)
		const center = graphic.point(0).center.x
		const scale = graphic.props.hScale ?? 1
		for (const [value, expected] of [
			[1.49, 1],
			[1.51, 2],
			[-1.49, -1],
			[-1.51, -2],
		] as const) {
			const hovered = graphic.pointSvg(center + value / scale)
			expect(hovered).toEqual(graphic.point(expected))
			expect(hovered.value).toEqual({ x: expected, y: expected * 2 })
		}
	})

	test('rounds large graduations to the nearest value while keeping the maximum visible', () => {
		const graphic = buildGraphic(
			{ minX: 0, maxX: 152345698, minY: 0, maxY: 152345698, point: (x) => x },
			200,
			200,
		)
		const props = graphic.props
		const size = { x: props.width, y: props.height }
		const center = getCenter(size, { x: props.hOffset ?? 0, y: props.vOffset ?? 0 })
		const bounds = getBounds(size, { x: props.hMargin ?? 0, y: props.vMargin ?? 0 })
		const builder = new GraduationBuilder(
			size,
			{ x: props.hScale ?? 1, y: props.vScale ?? 1 },
			center,
			bounds,
		)
		expect(builder.makeHGraduations(100).map((g) => g.value)).toEqual([150000000])
		expect(152345698 / (props.hScale ?? 1) + center.x).toBeLessThanOrEqual(bounds.right)
		expect(builder.makeVGraduations(100).map((g) => g.value)).toEqual([110000000])
	})

	test('rounds upwards when the nearest scale would clip the range', () => {
		const max = 152345698
		const graphic = buildGraphic(
			{ minX: 0, maxX: max, minY: 0, maxY: max, point: (x) => x },
			1200,
			900,
		)
		const { hScale, hOffset, width } = graphic.props
		expect(hScale).toBe(200000)
		expect(width / 2 + (hOffset ?? 0) + max / (hScale ?? 1)).toBeLessThanOrEqual(width - 10)
	})

	test.each([
		{ width: 1200, height: 900, min: 0, max: 152345698 },
		{ width: 1200, height: 900, min: -152345698, max: 152345698 },
		{ width: 2000, height: 1200, min: -9999999, max: 9999999 },
		{ width: 400, height: 200, min: -100, max: 100 },
		{ width: 12000, height: 200, min: 0, max: 100 },
		{ width: 24000, height: 200, min: 0, max: 100 },
		{ width: 24000, height: 400, min: -152345698, max: 152345698 },
	])(
		'keeps every visible graduation concise for $width × $height',
		({ width, height, min, max }) => {
			const graphic = buildGraphic(
				{ minX: min, maxX: max, minY: min, maxY: max, point: (x) => x },
				width,
				height,
			)
			const props = graphic.props
			const size = { x: width, y: height }
			const center = getCenter(size, { x: props.hOffset ?? 0, y: props.vOffset ?? 0 })
			const bounds = getBounds(size, { x: props.hMargin ?? 0, y: props.vMargin ?? 0 })
			const builder = new GraduationBuilder(
				size,
				{ x: props.hScale ?? 1, y: props.vScale ?? 1 },
				center,
				getGridBounds(center, bounds),
			)
			for (const { value } of [
				...builder.makeHGraduations(majorGridStep),
				...builder.makeVGraduations(majorGridStep),
			]) {
				expect(String(Math.abs(value)).replace(/0+$/, '').length).toBeLessThanOrEqual(2)
			}
			expect(center.x + min / (props.hScale ?? 1)).toBeGreaterThanOrEqual(bounds.left)
			expect(center.x + max / (props.hScale ?? 1)).toBeLessThanOrEqual(bounds.right)
			expect(center.y - max / (props.vScale ?? 1)).toBeGreaterThanOrEqual(bounds.top)
			expect(center.y - min / (props.vScale ?? 1)).toBeLessThanOrEqual(bounds.bottom)
		},
	)
})
