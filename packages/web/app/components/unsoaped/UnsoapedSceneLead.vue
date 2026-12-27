<script setup lang="ts">
import { MEDALS } from '~/utils/medals'

import type { storyScenes } from './story-scenes'

const props = defineProps<{
	scene: ReturnType<typeof storyScenes>[number]
	opening: boolean
	motion: boolean
}>()

const words = computed(() => props.scene.line.split(' '))
const figure = computed(() => props.scene.highlight)
const medal = computed(() => {
	const metric = figure.value?.promoted.values().next().value
	return MEDALS.find(({ key }) => metric?.label.toLowerCase() === `${key} medals`)
})
</script>

<template>
	<div class="scene-lead" :class="{ moving: motion }" :data-shape="scene.shape">
		<p v-if="!opening" data-enter="phrase">
			<template v-for="(word, i) in words" :key="i"
				><span :style="{ '--word': i }">{{ word }}</span
				>{{ ' ' }}</template
			>
		</p>
		<div v-if="figure" class="scene-figure" data-enter="stat">
			<img v-if="medal" :src="medal.src" alt="" width="112" height="112" />
			<strong>
				<span
					v-if="figure.count !== undefined"
					class="lead-counter"
					:data-value="figure.count"
					:data-final="figure.value"
					>{{ figure.value }}</span
				>
				<template v-else>{{ figure.value }}</template>
			</strong>
			{{ figure.label }}
		</div>
	</div>
</template>

<style scoped>
.scene-lead {
	grid-column: 1/-1;
	display: grid;
	justify-items: center;
	text-align: center;
	gap: 1.3rem;
	padding-block: clamp(2rem, 7svh, 6rem);
	min-width: 0;
}
@media (min-width: 1000px) {
	.scene-lead[data-shape='steps']:has(p + .scene-figure),
	.scene-lead[data-shape='road']:has(p + .scene-figure) {
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		align-items: center;
	}

	.scene-lead:is([data-shape='steps'], [data-shape='road']):has(p + .scene-figure) p {
		font-size: clamp(2.5rem, 5vw, 6rem);
		text-align: start;
	}
	.scene-lead:is([data-shape='steps'], [data-shape='road']):has(p + .scene-figure) strong {
		font-size: clamp(3rem, 6vw, 7rem);
	}
}
p {
	font-size: clamp(2rem, min(7vw, 11svh), 8rem);
	font-weight: 950;
	line-height: 0.98;
	letter-spacing: normal;
	text-wrap: balance;
	max-width: 19ch;
	overflow-wrap: anywhere;
}
p span {
	display: inline-block;
	max-width: 100%;
}
p span:last-child {
	font-style: italic;
}
.scene-figure img {
	justify-self: center;
	width: clamp(4.5rem, 12svh, 7rem);
	height: auto;
}
.lead-counter {
	font-variant-numeric: tabular-nums;
}
.scene-figure {
	min-width: 0;
	max-width: 100%;
	display: grid;
	gap: 0.55rem;
	font-weight: 750;
	font-size: clamp(1rem, 2vw, 1.6rem);
}
strong {
	overflow-wrap: anywhere;
	font-size: clamp(2.6rem, min(10vw, 14svh), 10rem);
	letter-spacing: normal;
	line-height: 1;
}
.scene-lead.moving p[data-shown] span {
	animation: word-rise 0.55s var(--snap) calc(var(--word) * 42ms) backwards;
}
@keyframes word-rise {
	from {
		opacity: 0;
		transform: translateY(0.55em) rotate(5deg) scale(0.85);
	}
}
</style>
