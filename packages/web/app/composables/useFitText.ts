import { useResizeObserver } from '@vueuse/core'
import type { Ref } from 'vue'

export function useFitText(heading: Readonly<Ref<HTMLElement | null>>, text: () => string) {
	function fit() {
		const element = heading.value
		if (!element?.clientWidth) return
		element.style.fontSize = ''
		if (element.scrollWidth <= element.clientWidth) return
		const naturalSize = Number.parseFloat(getComputedStyle(element).fontSize)
		element.style.fontSize = `${Math.floor((naturalSize * element.clientWidth) / element.scrollWidth)}px`
	}

	useResizeObserver(heading, fit)
	watch(text, fit, { flush: 'post' })
	onMounted(() => {
		void document.fonts.ready.then(fit)
	})
}
