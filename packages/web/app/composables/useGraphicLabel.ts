import { onBeforeUnmount, onMounted, shallowRef, watchPostEffect } from 'vue'
import {
	type GraphicLabelPlacement,
	placeGraphicLabel,
	type Rect2,
	type Vector2,
} from '~/utils/graphic2d'

type LabelOptions = {
	anchor: Vector2
	horizontal: 'center' | 'end'
	vertical: 'graduation' | 'center' | 'top' | 'bottom'
	bounds: Rect2
	text: string
	lastCharacterInRightMargin?: number
}

export function useGraphicLabel(options: () => LabelOptions | undefined) {
	const element = shallowRef<SVGTextElement | null>(null)
	const placement = shallowRef<GraphicLabelPlacement | undefined>()
	let frame = 0
	let observer: ResizeObserver | undefined
	let observed: SVGSVGElement | null = null
	let update: (() => void) | undefined

	function schedule() {
		cancelAnimationFrame(frame)
		frame = requestAnimationFrame(() => update?.())
	}

	watchPostEffect(() => {
		const el = element.value
		const current = options()
		if (!el || !current) {
			observer?.disconnect()
			observed = null
			placement.value = undefined
			update = undefined
			return
		}
		update = () => {
			if (!el.isConnected) return
			const box = el.getBBox()
			const count = el.getNumberOfChars()
			const lastCharacter =
				current.lastCharacterInRightMargin !== undefined && count > 0
					? el.getExtentOfChar(count - 1)
					: undefined
			const maxWidth = Math.max(0, current.bounds.right - current.bounds.left)
			const marginWidth =
				current.lastCharacterInRightMargin === undefined
					? maxWidth
					: Math.max(0, current.bounds.right - current.lastCharacterInRightMargin)
			const widthRatio = Math.min(
				1,
				box.width > 0 && maxWidth > 0 ? maxWidth / box.width : 1,
				lastCharacter && lastCharacter.width > 0 && marginWidth > 0
					? marginWidth / lastCharacter.width
					: 1,
			)
			const textLength = widthRatio < 1 ? box.width * widthRatio : undefined
			const x = Number(el.getAttribute('x') || 0)
			const y = Number(el.getAttribute('y') || 0)
			const scaleX = widthRatio
			const anchor =
				lastCharacter && current.lastCharacterInRightMargin !== undefined
					? {
							...current.anchor,
							x:
								current.lastCharacterInRightMargin +
								(marginWidth - lastCharacter.width * scaleX) / 2 +
								(box.x + box.width - lastCharacter.x) * scaleX,
						}
					: current.anchor
			placement.value = {
				...placeGraphicLabel(
					anchor,
					{
						x: (box.x - x) * scaleX,
						y: box.y - y,
						width: box.width * scaleX,
						height: box.height,
					},
					current.horizontal,
					current.vertical,
					current.bounds,
				),
			}
		}
		if (observer && observed !== el.ownerSVGElement) {
			observer.disconnect()
			observed = el.ownerSVGElement
			if (observed) observer.observe(observed)
		}
		schedule()
	})

	onMounted(() => {
		observer = new ResizeObserver(schedule)
		observed = element.value?.ownerSVGElement ?? null
		if (observed) observer.observe(observed)
		document.fonts?.addEventListener('loadingdone', schedule)
	})
	onBeforeUnmount(() => {
		cancelAnimationFrame(frame)
		observer?.disconnect()
		document.fonts?.removeEventListener('loadingdone', schedule)
	})
	return { element, placement }
}
