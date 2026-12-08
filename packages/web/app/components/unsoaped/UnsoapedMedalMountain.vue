<script setup lang="ts">
import { MEDALS } from '~/utils/medals'
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ chart: Extract<UnsoapedBlock, { type: 'chart' }> }>()
const number = new Intl.NumberFormat('en-GB')
const tiers = computed(() => props.chart.points.map((point, index, points) => ({
	label: point.label,
	count: point.value - (points[index + 1]?.value ?? 0),
	image: MEDALS.find((medal) => medal.key === point.label.toLowerCase())?.src,
})))
// The images are a bounded visual sample; the displayed counts remain exact.
const medals = computed(() => {
	const total = tiers.value.reduce((sum, tier) => sum + tier.count, 0)
	let position = 0
	return tiers.value.flatMap((tier, tierIndex) => {
		const amount = total > 0 && tier.count > 0 ? Math.max(1, Math.round(360 * tier.count / total)) : 0
		return Array.from({ length: amount }, (_, index) => {
			let row = 0
			let column = position++
			while (column >= Math.max(7, 26 - row)) {
				column -= Math.max(7, 26 - row)
				row++
			}
			const columns = Math.max(7, 26 - row)
			const seed = index * 47 + tierIndex * 131
			return {
				key: `${tierIndex}-${index}`,
				label: tier.label,
				image: tier.image,
				style: {
					'--x': `${(column - (columns - 1) / 2) * 3.4 + (seed % 9 - 4) * .3}%`,
					'--y': `${row * 3.1 + (seed % 5) * .3}%`,
					'--angle': `${seed % 95 - 47}deg`,
					'--start': `${(tierIndex + index / amount * .75) * (100 / tiers.value.length)}%`,
					'--end': `${(tierIndex + index / amount * .75 + .25) * (100 / tiers.value.length)}%`,
				},
			}
		})
	})
})
const mountain = useTemplateRef<HTMLElement>('mountain')
const progress = shallowRef(1)
let frame = 0
const currentTier = computed(() => Math.min(tiers.value.length - 1, Math.floor(progress.value * tiers.value.length)))
const total = computed(() => {
	const step = progress.value * tiers.value.length
	return tiers.value.reduce((sum, tier, index) => sum + tier.count * Math.max(0, Math.min(1, step - index)), 0)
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
	if (!CSS.supports('animation-timeline: view()') || matchMedia('(prefers-reduced-motion: reduce)').matches) return
	window.addEventListener('scroll', scheduleProgress, { passive: true })
	window.addEventListener('resize', scheduleProgress)
	scheduleProgress()
})
onBeforeUnmount(() => {
	window.removeEventListener('scroll', scheduleProgress)
	window.removeEventListener('resize', scheduleProgress)
	cancelAnimationFrame(frame)
})
</script>

<template>
	<div ref="mountain" class="medal-mountain">
		<div class="mountain-frame">
			<div class="mountain-copy">
				<p class="tier-name"><span class="static-label">Total medals</span><span class="animated-label">Adding {{ tiers[currentTier]?.label }} medals</span></p>
				<p class="tier-count" aria-hidden="true">
					<span class="static-label">{{ number.format(chart.points[0]?.value ?? 0) }}</span>
					<span class="animated-label">{{ number.format(Math.round(total)) }}</span>
				</p>
			</div>
			<div class="pile" aria-hidden="true">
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
					>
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
.medal-mountain { position: relative; margin-inline: calc(-1 * var(--rail)); }
.mountain-frame { position: relative; display: grid; align-content: start; min-height: 38rem; padding: clamp(1.5rem, 5vw, 5rem) var(--rail); overflow: clip; isolation: isolate; }
.mountain-copy { position: relative; z-index: 1; }
.animated-label { display: none; }
.tier-name { font-size: clamp(1.1rem, 2vw, 1.6rem); font-weight: 800; }
.tier-count { font-size: clamp(4rem, 12vw, 11rem); font-weight: 900; line-height: .95; font-variant-numeric: tabular-nums; }
.pile { position: absolute; inset: 13% 0 0; pointer-events: none; }
.pile img { position: absolute; bottom: var(--y); left: calc(50% + var(--x)); width: clamp(2.5rem, 5.5vw, 5rem); height: auto; transform: translateX(-50%) rotate(var(--angle)); }
@media (max-width: 750px) {
	.mountain-frame { min-height: 32rem; }
	.pile { inset-block-start: 25%; }
	.pile img { width: clamp(2rem, 7vw, 3.5rem); }
}
@supports (animation-timeline: view()) {
	@media (prefers-reduced-motion: no-preference) {
		.static-label { display: none; }
		.animated-label { display: inline; }
		.medal-mountain { min-height: 650svh; view-timeline: --medal-mountain block; }
		.mountain-frame { position: sticky; top: var(--nav-height); min-height: calc(100svh - var(--nav-height)); }
		.pile img {
			animation: medal-drop linear both;
			animation-timeline: --medal-mountain;
			animation-range: contain var(--start) contain var(--end);
		}
	}
}
@keyframes medal-drop {
	0% { transform: translate(-50%, -110svh) rotate(calc(var(--angle) - 100deg)); opacity: 0; animation-timing-function: ease-in; }
	2% { opacity: 1; }
	80% { transform: translate(-50%, 0) rotate(var(--angle)); animation-timing-function: ease-out; }
	90% { transform: translate(-50%, -0.65rem) rotate(calc(var(--angle) + 5deg)); animation-timing-function: ease-in; }
	100% { transform: translateX(-50%) rotate(var(--angle)); opacity: 1; }
}
</style>
