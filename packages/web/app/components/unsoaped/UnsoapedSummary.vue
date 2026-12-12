<script setup lang="ts">
import { MEDALS } from '~/utils/medals'
import { formatMetric } from './format'
import type { UnsoapedBlock, UnsoapedChapter } from './story-schema'

const props = defineProps<{
	summary: Extract<UnsoapedBlock, { type: 'summary' }>
	chapters: UnsoapedChapter[]
	player?: string
	through: string
}>()
const award = computed(() => props.chapters.find(chapter => chapter.id === 'personality')?.title)
const blocks = computed(() => new Map(props.chapters.flatMap(chapter => chapter.blocks).map(block => [block.id, block])))
const highlights = computed(() => {
	const sources = props.player ? [
		['your-global-ranking', 'Global rank'],
		['your-year-in-numbers', 'Records'],
		['your-year-in-numbers', 'Personal Bests'],
		['your-year-in-numbers', 'World Records'],
		['your-year-in-numbers', 'Tracks played'],
		['how-far-did-you-go', 'Distance'],
		['a-year-behind-the-wheel', 'Active days'],
		...(blocks.value.has('you-built-it-they-raced-it') ? [['you-built-it-they-raced-it', 'Blocks placed'] as const] : [['your-world-record-collection', 'Podiums (Top 3)'] as const]),
	] as const : [
		['the-year-in-numbers', 'Active players'],
		['the-year-in-numbers', 'Records'],
		['every-millisecond-counts', 'Personal Bests'],
		['every-millisecond-counts', 'World Records'],
		['the-year-in-numbers', 'Levels played'],
		['a-year-of-racing', 'Distance'],
		['never-race-alone', 'Online rooms'],
		['the-year-in-numbers', 'Workshop uploads'],
	] as const
	return sources.flatMap(([id, label]) => {
		const block = blocks.value.get(id)
		const metric = block && 'metrics' in block && block.metrics?.find(item => item.label === label)
		return metric ? [metric] : []
	})
})
const medals = computed(() => {
	const cabinet = blocks.value.get('your-trophy-cabinet')
	const totals = blocks.value.get('adventure-awaits')
	return MEDALS.map(({ key, src, tier }) => {
		const point = cabinet?.type === 'chart' ? cabinet.points[tier] : totals?.type === 'stats' ? totals.metrics[tier] : undefined
		return { key, src, count: point?.value?.toLocaleString('en-GB') }
	}).reverse()
})
</script>

<template>
	<article :id="summary.id" class="finish-sheet chapter-copy" :data-concept="summary.concept">
		<div class="sheet">
			<header>
				<div>
					<div class="identity">{{ player ?? 'Zeepkist Community' }}</div>
					<h2 id="recap-heading">{{ summary.title }}</h2>
					<div v-if="player && award" class="award">{{ award }}</div>
				</div>
				<img class="car" src="/unsoaped/soapbox-blue.png" alt="">
			</header>
			<dl class="highlights">
				<div v-for="metric in highlights" :key="metric.label">
					<dt>{{ metric.label }}</dt>
					<dd>{{ formatMetric(metric) }}</dd>
				</div>
			</dl>
			<dl class="medals" aria-label="Medals earned">
				<div v-for="medal in medals" :key="medal.key">
					<dt><img :src="medal.src" alt="">{{ medal.key }}</dt>
					<dd>{{ medal.count }}</dd>
				</div>
			</dl>
			<footer class="story-footer">
				<NuxtLink to="/" aria-label="Back to ZeepCentraal">zeepki.st</NuxtLink>
				<button type="button" popovertarget="recap-source">Through {{ through }} ⓘ</button>
				<p id="recap-source" popover>Snapshot through {{ through }} UTC. Racing totals use ghost checks marked pass or uncertain. Telemetry uses runs with available measurements.</p>
			</footer>
		</div>
	</article>
</template>

<style scoped>
.finish-sheet {
	height: calc(100dvh - var(--nav-height));
	scroll-margin-block-start: var(--nav-height);
	container-type: size;
	background: #17131d;
	color: #fffaf0;
}
.sheet {
	--lime: #e6ff55;
	--gap: min(2cqh, 2cqw);
	display: grid;
	grid-template-rows: 1.3fr 2fr 1fr auto;
	gap: var(--gap);
	height: 100%;
	max-width: 196cqh;
	margin: auto;
	padding: 3cqh 4cqw;
	font-weight: 750;
	line-height: 1;
}
header { position: relative; display: flex; align-items: center; text-align: left; isolation: isolate; }
header > div { max-width: 77%; }
.identity { color: var(--lime); font-size: min(4cqh, 5cqw); overflow-wrap: anywhere; }
.finish-sheet h2 { font-size: min(10cqh, 8cqw); font-weight: 950; margin-block: 1cqh; line-height: .98; }
.award { font-size: min(3.5cqh, 4.4cqw); color: #ff9a54; }
.car { position: absolute; right: 0; width: 31%; height: 100%; object-fit: contain; z-index: -1; }
.highlights, .medals { display: grid; align-items: stretch; }
.highlights { grid-template-columns: repeat(4, minmax(0,1fr)); gap: var(--gap); }
.highlights div { display: flex; flex-direction: column-reverse; justify-content: center; gap: 1cqh; background: #331e73; border-radius: min(2cqh,3cqw); }
.highlights div:first-child { background: var(--lime); color: #17131d; }
.highlights div:nth-child(4) { background: #ff9a54; color: #17131d; }
.highlights dd { font-size: min(5.5cqh,3.4cqw); font-weight: 900; }
.highlights dt { font-size: min(2.7cqh,1.65cqw); }
.medals { grid-template-columns: repeat(6,1fr); align-items: center; }
.medals dt { text-transform: capitalize; font-size: min(2.45cqh, 2.85cqw); color: #bfdfff; }
.medals img { height: min(9cqh,11cqw); margin: 0 auto .6cqh; }
.medals dd { font-size: min(3.6cqh, 3.95cqw); margin-top: .6cqh; }
footer { display: flex; justify-content: space-between; align-items: center; gap: 3cqw; font-size: min(2.4cqh,3.1cqw); }
footer a { color: var(--lime); }
footer::before { content: ''; order: 1; flex: 1; height: 2cqh; background: repeating-conic-gradient(#fffaf0 0 25%, transparent 0 50%) 0 0 / 2cqh 2cqh; }
footer button { order: 2; cursor: pointer; }
footer :is(a, button):hover { text-decoration: underline; }
#recap-source { margin: auto; padding: 1.5rem; max-width: min(90vw, 32rem); font-size: 1rem; line-height: 1.5; border-radius: 1rem; }
#recap-source::backdrop { background: #17131dbb; }
@container (aspect-ratio < 1/1) {
	.sheet { grid-template-rows: 1fr 2.8fr 1fr auto; }
	.highlights { grid-template-columns: repeat(2,minmax(0,1fr)); }
	.highlights dd { font-size: min(5cqh,6.6cqw); }
	.highlights dt { font-size: min(2.6cqh,3.5cqw); }
	.medals img { height: min(8cqh,12cqw); }
}
</style>
