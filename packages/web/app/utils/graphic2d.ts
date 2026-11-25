export type Vector2 = { x: number; y: number }
export type Rect2 = { top: number; left: number; bottom: number; right: number }

export type Graphic2DProps = {
	width: number
	height: number
	showGraduations?: boolean
	showGrid?: boolean
	showZero?: boolean
	hAxisLabel?: string
	vAxisLabel?: string
	hAxisColor?: string
	vAxisColor?: string
	centerColor?: string
	hScale?: number
	vScale?: number
	hMargin?: number
	vMargin?: number
	hOffset?: number
	vOffset?: number
}

export type GraphicDefinition = {
	minX: number
	maxX: number
	minY: number
	maxY: number
	point: (x: number) => number
}

export type GraphicPointResult = { x: number; y: number; value: Vector2; center: Vector2 }

export type Graphic = {
	props: Graphic2DProps
	paths: { d: string; class: string }[]
	point: (x: number) => GraphicPointResult
	pointSvg: (x: number) => GraphicPointResult
}

export type Graduation = {
	path: string
	position: number
	value: number
	textX: number
	textY: number
	backdrop: { x: number; y: number; w: number; h: number }
}
export type GraphicLabelPlacement = {
	textX: number
	textY: number
	backdrop: { x: number; y: number; w: number; h: number }
}

export type GraphicLabelMetrics = { x: number; y: number; width: number; height: number }

export function placeGraphicLabel(
	anchor: Vector2,
	metrics: GraphicLabelMetrics,
	horizontal: 'center' | 'end',
	vertical: 'graduation' | 'center' | 'top' | 'bottom',
	bounds?: Rect2,
): GraphicLabelPlacement {
	let left = horizontal === 'center' ? anchor.x - metrics.width / 2 : anchor.x - metrics.width
	let top =
		vertical === 'center'
			? anchor.y - metrics.height / 2
			: vertical === 'bottom'
				? anchor.y - metrics.height
				: vertical === 'graduation'
					? anchor.y - metrics.height / 4
					: anchor.y
	if (bounds) {
		left = Math.max(bounds.left, Math.min(left, bounds.right - metrics.width))
		top = Math.max(bounds.top, Math.min(top, bounds.bottom - metrics.height))
	}
	return {
		textX: left - metrics.x,
		textY: top - metrics.y,
		backdrop: { x: left - 2, y: top, w: metrics.width + 4, h: metrics.height },
	}
}
const backdropDefault = { x: 0, y: 0, w: 0, h: 0 }

export const graphic2dConstants: {
	readonly xLabel: string
	readonly yLabel: string
	readonly zLabel: string
	readonly xColor: string
	readonly yColor: string
	readonly zColor: string
	readonly xClass: string
	readonly yClass: string
	readonly zClass: string
} = {
	xLabel: 'x',
	yLabel: 'y',
	zLabel: 'z',
	xColor: '#FF0000',
	yColor: '#00FF00',
	zColor: '#4040FF',
	xClass: 'text-[#FF0000]',
	yClass: 'text-[#00FF00]',
	zClass: 'text-[#4040FF]',
}
export const local2dConstants: {
	readonly xColor: string
	readonly yColor: string
	readonly zColor: string
	readonly xClass: string
	readonly yClass: string
	readonly zClass: string
} = {
	xColor: '#C00000',
	yColor: '#00C000',
	zColor: '#2020FF',
	xClass: 'text-[#C00000]',
	yClass: 'text-[#00C000]',
	zClass: 'text-[#2020FF]',
}

export function getCenter(size: Vector2, offset: Vector2): Vector2 {
	return { x: size.x / 2 + offset.x, y: size.y / 2 - offset.y }
}

export function getBounds(size: Vector2, margin: Vector2): Rect2 {
	return { top: margin.y, left: margin.x, bottom: size.y - margin.y, right: size.x - margin.x }
}

export const majorGridStep = 100
export const maxGraduationIndex = 99

export function getGridBounds(center: Vector2, boundaries: Rect2): Rect2 {
	const limit = majorGridStep * maxGraduationIndex
	return {
		left: Math.max(boundaries.left, center.x - limit),
		right: Math.min(boundaries.right, center.x + limit),
		top: Math.max(boundaries.top, center.y - limit),
		bottom: Math.min(boundaries.bottom, center.y + limit),
	}
}

type SkipFn = (v: number) => boolean
type GridPathFn = (start: number, end: number, position: number) => string
const hGridPattern: GridPathFn = (start, end, position) => `M${position} ${start}V${end}`
const vGridPattern: GridPathFn = (start, end, position) => `M${start} ${position}H${end}`

function makeGridPathSingle(
	start: number,
	end: number,
	lineStart: number,
	lineEnd: number,
	step: number,
	pattern: GridPathFn,
	skip: SkipFn,
): string {
	const path: string[] = []
	for (let i = start; i <= end; i += step) {
		if (skip(i)) {
			continue
		}
		path.push(pattern(lineStart, lineEnd, i))
	}
	return path.join('')
}

export function makeGridPath(
	center: Vector2,
	boundaries: Rect2,
	step: number,
	skip: SkipFn,
): string {
	if (boundaries.left > boundaries.right || boundaries.top > boundaries.bottom) return ''
	const startH = -Math.floor((center.x - boundaries.left) / step) * step + center.x
	const endH = Math.floor((boundaries.right - center.x) / step) * step + center.x
	const startV = -Math.floor((center.y - boundaries.top) / step) * step + center.y
	const endV = Math.floor((boundaries.bottom - center.y) / step) * step + center.y
	const skipH: SkipFn = (i) => i === center.x || skip(i - center.x)
	const skipV: SkipFn = (i) => i === center.y || skip(i - center.y)
	return [
		makeGridPathSingle(
			startH,
			endH,
			boundaries.top,
			boundaries.bottom,
			step,
			hGridPattern,
			skipH,
		),
		makeGridPathSingle(
			startV,
			endV,
			boundaries.left,
			boundaries.right,
			step,
			vGridPattern,
			skipV,
		),
	].join('')
}

export class GraduationBuilder {
	private readonly min: Vector2
	private readonly max: Vector2
	private readonly hTop: number
	private readonly vLeft: number

	constructor(
		private readonly size: Vector2,
		private readonly scale: Vector2,
		private readonly center: Vector2,
		boundaries: Rect2,
	) {
		this.min = { x: boundaries.left, y: boundaries.top }
		this.max = { x: boundaries.right, y: boundaries.bottom }
		this.hTop = center.y - 5
		this.vLeft = center.x - 5
	}

	private makeHGraduation(offset: number): Graduation {
		const position = this.center.x + offset
		return {
			path: `M${position} ${this.hTop}v10`,
			value: offset * this.scale.x,
			position: position,
			textX: this.size.x,
			textY: this.size.y,
			backdrop: backdropDefault,
		}
	}

	private makeVGraduation(offset: number): Graduation {
		const position = this.center.y + offset
		return {
			path: `M${this.vLeft} ${position}h10`,
			value: -offset * this.scale.y,
			position: position,
			textX: this.size.x,
			textY: this.size.y,
			backdrop: backdropDefault,
		}
	}

	private makeGraduationInternal(
		step: number,
		start: number,
		end: number,
		creator: (this: GraduationBuilder, offset: number) => Graduation,
	): Graduation[] {
		const items: Graduation[] = []
		for (let i = start; i <= end; i++) {
			if (i !== 0) {
				items.push(creator.call(this, i * step))
			}
		}
		return items
	}

	public makeHGraduations(step: number): Graduation[] {
		if (this.min.x > this.max.x || this.min.y > this.max.y) return []
		const startH = -Math.floor((this.center.x - this.min.x) / step)
		const endH = Math.floor((this.max.x - this.center.x) / step)
		return this.makeGraduationInternal(step, startH, endH, this.makeHGraduation)
	}

	public makeVGraduations(step: number): Graduation[] {
		if (this.min.x > this.max.x || this.min.y > this.max.y) return []
		const startV = -Math.floor((this.center.y - this.min.y) / step)
		const endV = Math.floor((this.max.y - this.center.y) / step)
		return this.makeGraduationInternal(step, startV, endV, this.makeVGraduation)
	}
}

export class GraduationUpdate {
	private readonly right: number
	private readonly top: number

	constructor(
		center: Vector2,
		private readonly ratio: Vector2,
	) {
		this.right = center.x - 10
		this.top = center.y + 10
	}

	private computeGraduationHPlacement(g: Graduation, rect: DOMRect): void {
		const width = this.ratio.x * rect.width
		const height = this.ratio.y * rect.height
		Object.assign(
			g,
			placeGraphicLabel(
				{ x: g.position, y: this.top },
				{ x: 0, y: -height * 0.75, width, height },
				'center',
				'graduation',
			),
		)
	}

	private computeGraduationVPlacement(g: Graduation, rect: DOMRect): void {
		const width = this.ratio.x * rect.width
		const height = this.ratio.y * rect.height
		Object.assign(
			g,
			placeGraphicLabel(
				{ x: this.right, y: g.position },
				{ x: 0, y: -height * 0.75, width, height },
				'end',
				'center',
			),
		)
	}

	private updateGraduation(
		g: Graduation,
		id: string,
		compute: (this: GraduationUpdate, g: Graduation, rect: DOMRect) => void,
	): void {
		const el = document.getElementById(id) as Element | null
		if (el) {
			compute.call(this, g, el.getBoundingClientRect())
		}
	}

	public update(
		graduationsId: string,
		graduationsH: ReadonlyArray<Graduation>,
		graduationsV: ReadonlyArray<Graduation>,
	): void {
		graduationsH.forEach((g) => {
			this.updateGraduation(
				g,
				`${graduationsId}_v_${g.value.toFixed()}`,
				this.computeGraduationHPlacement,
			)
		})
		graduationsV.forEach((g) => {
			this.updateGraduation(
				g,
				`${graduationsId}_h_${g.value.toFixed()}`,
				this.computeGraduationVPlacement,
			)
		})
	}
}
