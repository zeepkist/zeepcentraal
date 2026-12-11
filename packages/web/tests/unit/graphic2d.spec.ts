import { afterEach, describe, expect, test, vi } from 'vitest'
import {
	GraduationBuilder,
	GraduationUpdate,
	getBounds,
	getCenter,
	getGridBounds,
	makeGridPath,
	placeGraphicLabel,
} from '../../app/utils/graphic2d'

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('graphic geometry', () => {
	test('places measured labels and clamps their backdrops to the graphic', () => {
		const metrics = { x: 1, y: -9, width: 40, height: 12 }
		expect(placeGraphicLabel({ x: 100, y: 80 }, metrics, 'center', 'graduation')).toEqual({
			textX: 79,
			textY: 86,
			backdrop: { x: 78, y: 77, w: 44, h: 12 },
		})
		expect(
			placeGraphicLabel({ x: 10, y: 4 }, metrics, 'end', 'center', {
				left: 2,
				right: 298,
				top: 0,
				bottom: 300,
			}),
		).toEqual({
			textX: 1,
			textY: 9,
			backdrop: { x: 0, y: 0, w: 44, h: 12 },
		})
		expect(placeGraphicLabel({ x: 100, y: 19 }, metrics, 'end', 'bottom')).toEqual({
			textX: 59,
			textY: 16,
			backdrop: { x: 58, y: 7, w: 44, h: 12 },
		})
	})

	test('applies independent margins and offsets, with positive vertical offset upwards', () => {
		const size = { x: 320, y: 200 }
		expect(getCenter(size, { x: -20, y: 30 })).toEqual({ x: 140, y: 70 })
		expect(getBounds(size, { x: 15, y: 25 })).toEqual({
			left: 15,
			right: 305,
			top: 25,
			bottom: 175,
		})
	})

	test('generates grid lines relative to the shifted center and skips major lines', () => {
		const center = { x: 140, y: 70 }
		const bounds = { left: 15, right: 305, top: 25, bottom: 175 }
		expect(makeGridPath(center, bounds, 50, (offset) => offset % 100 === 0)).toBe(
			'M90 25V175M190 25V175M290 25V175M15 120H305',
		)
		expect(makeGridPath(center, bounds, 100, () => false)).toBe(
			'M40 25V175M240 25V175M15 170H305',
		)
	})

	test('caps both axes around the origin while preserving fixed steps', () => {
		const center = { x: 12000, y: 12000 }
		const bounds = getGridBounds(center, { left: 10, right: 23990, top: 10, bottom: 23990 })
		expect(bounds).toEqual({ left: 2100, right: 21900, top: 2100, bottom: 21900 })
		const builder = new GraduationBuilder(
			{ x: 24000, y: 24000 },
			{ x: 1, y: 1 },
			center,
			bounds,
		)
		const horizontal = builder.makeHGraduations(100)
		const vertical = builder.makeVGraduations(100)
		expect(horizontal).toHaveLength(198)
		expect(vertical).toHaveLength(198)
		expect(horizontal.map((item) => item.value)).toContain(-9900)
		expect(horizontal.map((item) => item.value)).toContain(9900)
		expect(vertical.map((item) => item.value)).toContain(-9900)
		expect(vertical.map((item) => item.value)).toContain(9900)
		const grid = makeGridPath(center, bounds, 20, (offset) => offset % 100 === 0)
		expect(grid).toContain('M12020 2100V21900')
		expect(grid).not.toContain('M21920 ')
		expect(grid).not.toContain('M120 2100')
	})

	test('produces no grid or graduations when the capped region is outside the viewport', () => {
		const center = { x: -11000, y: 100 }
		const bounds = getGridBounds(center, { left: 0, right: 200, top: 0, bottom: 200 })
		const builder = new GraduationBuilder({ x: 200, y: 200 }, { x: 1, y: 1 }, center, bounds)
		expect(makeGridPath(center, bounds, 20, () => false)).toBe('')
		expect(builder.makeHGraduations(100)).toEqual([])
		expect(builder.makeVGraduations(100)).toEqual([])
	})
})

describe('graduation generation', () => {
	test('clips to margins, excludes zero and scales values independently of positions', () => {
		const builder = new GraduationBuilder(
			{ x: 320, y: 200 },
			{ x: 2, y: 0.5 },
			{ x: 140, y: 70 },
			{ left: 15, right: 305, top: 25, bottom: 175 },
		)
		expect(builder.makeHGraduations(50)).toEqual([
			{
				path: 'M40 65v10',
				position: 40,
				value: -200,
				textX: 320,
				textY: 200,
				backdrop: { x: 0, y: 0, w: 0, h: 0 },
			},
			{
				path: 'M90 65v10',
				position: 90,
				value: -100,
				textX: 320,
				textY: 200,
				backdrop: { x: 0, y: 0, w: 0, h: 0 },
			},
			{
				path: 'M190 65v10',
				position: 190,
				value: 100,
				textX: 320,
				textY: 200,
				backdrop: { x: 0, y: 0, w: 0, h: 0 },
			},
			{
				path: 'M240 65v10',
				position: 240,
				value: 200,
				textX: 320,
				textY: 200,
				backdrop: { x: 0, y: 0, w: 0, h: 0 },
			},
			{
				path: 'M290 65v10',
				position: 290,
				value: 300,
				textX: 320,
				textY: 200,
				backdrop: { x: 0, y: 0, w: 0, h: 0 },
			},
		])
		expect(builder.makeVGraduations(50)).toEqual([
			{
				path: 'M135 120h10',
				position: 120,
				value: -25,
				textX: 320,
				textY: 200,
				backdrop: { x: 0, y: 0, w: 0, h: 0 },
			},
			{
				path: 'M135 170h10',
				position: 170,
				value: -50,
				textX: 320,
				textY: 200,
				backdrop: { x: 0, y: 0, w: 0, h: 0 },
			},
		])
	})

	test('includes boundary graduations and yields none when only the origin fits', () => {
		const builder = new GraduationBuilder(
			{ x: 200, y: 200 },
			{ x: 1, y: 1 },
			{ x: 100, y: 100 },
			{ left: 0, right: 200, top: 0, bottom: 200 },
		)
		expect(
			builder.makeHGraduations(100).map(({ position, value }) => [position, value]),
		).toEqual([
			[0, -100],
			[200, 100],
		])
		expect(
			builder.makeVGraduations(100).map(({ position, value }) => [position, value]),
		).toEqual([
			[0, 100],
			[200, -100],
		])
		expect(builder.makeHGraduations(101)).toEqual([])
		expect(builder.makeVGraduations(101)).toEqual([])
	})

	test('places labels and backdrops using each rendered-to-SVG ratio', () => {
		const builder = new GraduationBuilder(
			{ x: 300, y: 300 },
			{ x: 2, y: 0.5 },
			{ x: 150, y: 150 },
			{ left: 10, right: 290, top: 10, bottom: 290 },
		)
		const horizontal = builder.makeHGraduations(100)
		const vertical = builder.makeVGraduations(100)
		const getElementById = vi.fn((id: string) =>
			id === 'chart_v_200' || id === 'chart_h_50'
				? { getBoundingClientRect: () => ({ width: 20, height: 12 }) }
				: null,
		)
		vi.stubGlobal('document', { getElementById })
		new GraduationUpdate({ x: 150, y: 150 }, { x: 2, y: 3 }).update(
			'chart',
			horizontal,
			vertical,
		)
		expect(getElementById.mock.calls.map(([id]) => id)).toEqual([
			'chart_v_-200',
			'chart_v_200',
			'chart_h_50',
			'chart_h_-50',
		])
		expect(horizontal[1]).toMatchObject({
			textX: 230,
			textY: 178,
			backdrop: { x: 228, y: 151, w: 44, h: 36 },
		})
		expect(vertical[0]).toMatchObject({
			textX: 100,
			textY: 59,
			backdrop: { x: 98, y: 32, w: 44, h: 36 },
		})
		expect(horizontal[0]).toMatchObject({
			textX: 300,
			textY: 300,
			backdrop: { x: 0, y: 0, w: 0, h: 0 },
		})
	})
})
