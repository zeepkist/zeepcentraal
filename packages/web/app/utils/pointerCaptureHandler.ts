declare global {
	interface Element {
		addEventListener(
			type: 'pointerdown' | 'pointermove' | 'lostpointercapture',
			listener: (e: PointerEvent) => void,
			capture?: boolean,
		): void
	}
}

/**
 * Base class to handle pointer capture in an SVG.
 *
 * Takes an element to listen on and an element which is the zero, in the same SVG.
 * And fixed offset on the listen element if its top left corner is not its zero point.
 */
export abstract class PointerCaptureHandler {
	private offsetX: number = 0
	private offsetY: number = 0
	private isDragging: boolean = false
	private readonly root: SVGSVGElement
	protected readonly width: number
	protected readonly height: number

	protected constructor(
		private readonly el: Element,
		private readonly refEl: Element,
		private readonly dX: number,
		private readonly dY: number,
	) {
		const root = el.closest<SVGSVGElement>('svg')
		const width = root?.getAttribute('width')
		const height = root?.getAttribute('height')
		if (!root || !width || !height) {
			throw new Error(
				'Broken template, cannot find parent svg element or its size attributes.',
			)
		}
		if (refEl.closest('svg') !== root) {
			throw new Error('Broken template, reference element must belong to the same svg.')
		}
		this.root = root
		this.width = parseInt(width, 10)
		this.height = parseInt(height, 10)
		el.addEventListener('pointerdown', this.handlePointerDown.bind(this))
		el.addEventListener('pointermove', this.handlePointerMove.bind(this))
		el.addEventListener('lostpointercapture', this.handleLostCapture.bind(this))
	}

	protected getRatio(): [number, number] {
		const rect = this.root.getBoundingClientRect()
		const xRatio = this.width / rect.width
		const yRatio = this.height / rect.height
		return [xRatio, yRatio]
	}

	private handlePointerDown(e: PointerEvent) {
		if (e.button !== 0 && e.pointerType === 'mouse') return
		const [xRatio, yRatio] = this.getRatio()
		const rect = this.el.getBoundingClientRect()
		const dX = this.dX / xRatio
		this.offsetX = e.clientX - rect.left - dX
		const dY = this.dY / yRatio
		this.offsetY = e.clientY - rect.top - dY
		this.isDragging = true
		this.enterCapture()
		this.el.setPointerCapture(e.pointerId)
	}

	private handlePointerMove(e: PointerEvent) {
		if (!this.isDragging) return
		const rect = this.refEl.getBoundingClientRect()
		const x = e.clientX - rect.left - this.offsetX
		const y = e.clientY - rect.top - this.offsetY
		const [xRatio, yRatio] = this.getRatio()
		this.applyPosition(x * xRatio, y * yRatio)
	}

	private handleLostCapture(_: PointerEvent) {
		this.isDragging = false
		this.exitCapture()
	}

	protected abstract enterCapture(): void
	protected abstract applyPosition(dX: number, dY: number): void
	protected abstract exitCapture(): void
}
