<script setup lang="ts">
import { MEDALS } from '~/utils/medals'

import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ chart: Extract<UnsoapedBlock, { type: 'chart' }> }>()
const number = new Intl.NumberFormat('en-GB')
const tiers = computed(() =>
	props.chart.points.map((point, index, points) => ({
		label: point.label,
		count: point.value - (points[index + 1]?.value ?? 0),
		image: MEDALS.find((medal) => medal.key === point.label.toLowerCase())?.src,
	})),
)
// The images are a bounded visual sample; the displayed counts remain exact.
const pile = useTemplateRef<HTMLElement>('pile')
const aspect = shallowRef(1)
let observer: ResizeObserver | undefined
const medals = computed(() => {
	const total = tiers.value.reduce((sum, tier) => sum + tier.count, 0)
	const amounts = tiers.value.map((tier) =>
		total > 0 && tier.count > 0 ? Math.max(1, Math.round((360 * tier.count) / total)) : 0,
	)
	const size = amounts.reduce((sum, amount) => sum + amount, 0)
	const rows = Math.min(size, Math.max(1, Math.round(Math.sqrt(size / aspect.value))))
	// A rotating square needs half its diagonal clear on every side.
	const width = Math.min((165 * rows) / size, 100 / aspect.value)
	const inset = width * Math.SQRT1_2
	function center(index: number, count: number, margin: number, jitter: number) {
		if (count <= 1) return '50%'
		const offset = index === 0 || index === count - 1 ? 0 : jitter
		return `${margin + ((index + offset) * (100 - 2 * margin)) / (count - 1)}%`
	}
	let position = 0
	return tiers.value.flatMap((tier, tierIndex) => {
		const amount = amounts[tierIndex] ?? 0
		return Array.from({ length: amount }, (_, index) => {
			// Spread rounding differences across rows so the last row also fills the width.
			const row = Math.floor((position * rows) / size)
			const first = Math.ceil((row * size) / rows)
			const columns = Math.ceil(((row + 1) * size) / rows) - first
			const column = position++ - first
			const seed = index * 47 + tierIndex * 131
			return {
				key: `${tierIndex}-${index}`,
				label: tier.label,
				image: tier.image,
				style: {
					'--x': center(column, columns, inset, ((seed % 9) - 4) * 0.035),
					'--y': center(row, rows, inset * aspect.value, ((seed % 5) - 2) * 0.05),
					'--width': `${width}%`,
					'--angle': `${(seed % 95) - 47}deg`,
					'--start': `${(tierIndex + (index / amount) * 0.75) * (100 / tiers.value.length)}%`,
					'--end': `${(tierIndex + (index / amount) * 0.75 + 0.25) * (100 / tiers.value.length)}%`,
				},
			}
		})
	})
})
const mountain = useTemplateRef<HTMLElement>('mountain')
const progress = shallowRef(1)
let frame = 0
const total = computed(() => {
	const step = progress.value * tiers.value.length
	return tiers.value.reduce(
		(sum, tier, index) => sum + tier.count * Math.max(0, Math.min(1, step - index)),
		0,
	)
})
function updateProgress() {
	frame = 0
	const element = mountain.value
	if (!element) return
	const rect = element.getBoundingClientRect()
	const distance = Math.max(1, rect.height - window.innerHeight)
	progress.value = Math.max(0, Math.min(1, -rect.top / distance))
}
function scheduleProgress() {
	if (!frame) frame = requestAnimationFrame(updateProgress)
}
onMounted(() => {
	observer = new ResizeObserver((entries) => {
		if (entries.some((entry) => entry.target === mountain.value)) scheduleProgress()
		const entry = entries.find((entry) => entry.target === pile.value)
		if (entry?.contentRect.height && entry.contentRect.width)
			aspect.value = entry.contentRect.width / entry.contentRect.height
	})
	if (pile.value) observer.observe(pile.value)
	if (!CSS.supports('animation-timeline: view()')) return
	if (mountain.value) observer.observe(mountain.value)
	window.addEventListener('scroll', scheduleProgress, { passive: true })
	window.addEventListener('resize', scheduleProgress)
	scheduleProgress()
})
onBeforeUnmount(() => {
	observer?.disconnect()
	window.removeEventListener('scroll', scheduleProgress)
	window.removeEventListener('resize', scheduleProgress)
	cancelAnimationFrame(frame)
})
</script>

<template>
	<div ref="mountain" class="medal-mountain">
		<div class="mountain-frame">
			<div class="mountain-copy">
				<h3 class="tier-name">{{ chart.title }}</h3>
				<p class="tier-count" aria-hidden="true">
					<span class="static-label">{{
						number.format(chart.points[0]?.value ?? 0)
					}}</span>
					<span class="animated-label">{{ number.format(Math.round(total)) }}</span>
				</p>
			</div>
			<div ref="pile" class="pile" aria-hidden="true">
				<img
					v-for="medal in medals"
					:key="medal.key"
					:src="medal.image"
					:style="medal.style"
					:data-tier="medal.label"
					alt=""
					width="128"
					height="128"
					loading="lazy"
					decoding="async"
				/>
			</div>
		</div>
		<dl class="sr-only">
			<div>
				<dt>Total medals</dt>
				<dd>{{ number.format(chart.points[0]?.value ?? 0) }}</dd>
			</div>
			<div v-for="tier in tiers" :key="tier.label">
				<dt>{{ tier.label }} medals</dt>
				<dd>{{ number.format(tier.count) }}</dd>
			</div>
		</dl>
	</div>
</template>

<style scoped>
.medal-mountain {
	position: relative;
	margin-inline: min(calc(-1 * var(--rail)), calc(50% - 50vw));
}
.mountain-frame {
	position: relative;
	display: grid;
	grid-template-rows: auto 1fr;
	height: calc(100dvh - var(--nav-height));
	isolation: isolate;
}
.mountain-copy {
	position: relative;
	z-index: 1;
	padding: 3svh var(--rail);
	text-align: center;
}
.animated-label {
	display: none;
}
.tier-name {
	font-size: clamp(1.1rem, 2vw, 1.6rem);
	font-weight: 800;
}
.tier-count {
	font-size: min(15vw, 17svh, 11rem);
	font-weight: 900;
	line-height: 0.95;
	font-variant-numeric: tabular-nums;
}
.pile {
	position: relative;
	pointer-events: none;
}
.pile img {
	position: absolute;
	bottom: var(--y);
	left: var(--x);
	width: var(--width);
	height: auto;
	translate: 0 50%;
	transform: translateX(-50%) rotate(var(--angle));
}
@supports (animation-timeline: view()) {
	@scope (.unsoaped-story[data-active]) {
		.static-label {
			display: none;
		}
		.animated-label {
			display: inline;
		}
		.medal-mountain {
			min-height: 650svh;
			view-timeline: --medal-mountain block;
		}
		.mountain-frame {
			position: sticky;
			top: var(--nav-height);
		}
		.pile img {
			animation: medal-drop linear both;
			animation-timeline: --medal-mountain;
			animation-range: contain var(--start) contain var(--end);
		}
	}
}
@keyframes medal-drop {
	0% {
		transform: translate(-50%, -110dvh) rotate(calc(var(--angle) - 100deg));
		opacity: 0;
		animation-timing-function: ease-in;
	}
	2% {
		opacity: 1;
	}
	80% {
		transform: translate(-50%, 0) rotate(var(--angle));
		animation-timing-function: ease-out;
	}
	90% {
		transform: translate(-50%, -0.65rem) rotate(calc(var(--angle) + 5deg));
		animation-timing-function: ease-in;
	}
	100% {
		transform: translateX(-50%) rotate(var(--angle));
		opacity: 1;
	}
}
</style>
