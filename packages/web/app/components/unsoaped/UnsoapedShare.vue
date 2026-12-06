<script setup lang="ts">
import { formatMetric } from './format'
import type { UnsoapedMetric } from './story-schema'

const props = defineProps<{ title: string; year: number; path: string; metrics: UnsoapedMetric[] }>()
const status = shallowRef('')
const ready = shallowRef(false)
onMounted(() => { ready.value = true })
const shareUrl = shallowRef('')

async function copy() {
	shareUrl.value = new URL(props.path, location.origin).href
	try {
		await navigator.clipboard.writeText(shareUrl.value)
		status.value = 'Link copied.'
	} catch {
		status.value = 'Select the link below to copy it.'
	}
}

function fit(context: CanvasRenderingContext2D, text: string, width: number, size: number) {
	context.font = `900 ${size}px DINish, sans-serif`
	if (context.measureText(text).width > width) {
		context.font = `900 ${Math.floor((size * width) / context.measureText(text).width)}px DINish, sans-serif`
	}
}
async function saveCard() {
	await document.fonts.ready
	const canvas = document.createElement('canvas')
	canvas.width = 1080
	canvas.height = 1080
	const context = canvas.getContext('2d')
	if (!context) { status.value = 'Card export unavailable.'; return }

	context.fillStyle = '#17131d'
	context.fillRect(0, 0, 1080, 1080)
	context.fillStyle = '#e6ff55'
	context.fillRect(0, 0, 1080, 175)
	context.fillStyle = '#17131d'
	fit(context, 'ZEEPKIST UNSOAPED', 900, 68)
	context.fillText('ZEEPKIST UNSOAPED', 64, 105)
	context.fillStyle = '#e6ff55'
	context.font = '700 31px DINish, sans-serif'
	context.fillText(`${props.year}  /  FICTIONAL SAMPLE DATA`, 64, 239)
	context.fillStyle = '#fffaf0'
	fit(context, props.title, 950, 82)
	context.fillText(props.title, 64, 366)
	for (const [index, metric] of props.metrics.slice(0, 6).entries()) {
		const x = index % 2 === 0 ? 64 : 570
		const y = 520 + (Math.floor(index / 2) * 166)
		const value = formatMetric(metric)
		context.fillStyle = '#e6ff55'
		fit(context, value, 445, 64)
		context.fillText(value, x, y)
		context.fillStyle = '#fffaf0'
		fit(context, metric.label, 445, 24)
		context.fillText(metric.label, x, y + 40)
	}
	canvas.toBlob((blob) => {
		if (!blob) { status.value = 'Card export unavailable.'; return }
		const url = URL.createObjectURL(blob)
		const link = document.createElement('a')
		link.href = url
		link.download = `zeepkist-unsoaped-${props.year}-${props.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}.png`
		link.click()
		setTimeout(() => URL.revokeObjectURL(url), 1000)
		status.value = 'Card downloaded.'
	}, 'image/png')
}
</script>

<template>
	<div class="share-actions">
		<button type="button" class="share-button" :disabled="!ready" @click="copy">Copy link<span class="sr-only"> for {{ title }}</span></button>
		<button v-if="metrics.length" type="button" class="share-button" :disabled="!ready" @click="saveCard">Save PNG<span class="sr-only"> for {{ title }}</span></button>
		<p v-if="status" role="status">{{ status }}</p>
		<input v-if="shareUrl && status !== 'Link copied.' && status !== 'Card downloaded.'" class="share-url" :value="shareUrl" aria-label="Public recap URL" readonly @focus="($event.target as HTMLInputElement).select()">
	</div>
</template>

<style scoped>
.share-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .55rem; font-size: .78rem; }
.share-button { cursor: pointer; border: 1px solid currentColor; padding: .38rem .66rem; font-weight: 750; }
.share-button:disabled { cursor: default; opacity: .6; }
.share-button:enabled:hover { background: var(--scene-fg); color: var(--scene-bg); }
.share-url { max-width: 100%; border: 1px solid currentColor; padding: .4rem; }
</style>
