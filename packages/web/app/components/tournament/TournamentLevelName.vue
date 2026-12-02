<script setup lang="ts">
import { useResizeObserver } from '@vueuse/core'

const props = defineProps<{ name: string; as: 'h1' | 'h3' }>()
const heading = useTemplateRef<HTMLElement>('heading')

function fit() {
	const element = heading.value
	if (!element?.clientWidth) return
	element.style.fontSize = ''
	if (element.scrollWidth <= element.clientWidth) return
	const naturalSize = Number.parseFloat(getComputedStyle(element).fontSize)
	element.style.fontSize = `${Math.floor(naturalSize * element.clientWidth / element.scrollWidth)}px`
}

useResizeObserver(heading, fit)
watch(() => props.name, fit, { flush: 'post' })
onMounted(() => { void document.fonts.ready.then(fit) })
</script>

<template>
	<component :is="as" ref="heading" class="min-w-0 overflow-hidden font-black whitespace-nowrap text-highlighted">{{ name }}</component>
</template>
