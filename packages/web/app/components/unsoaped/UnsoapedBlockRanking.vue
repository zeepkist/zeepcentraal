<script setup lang="ts">
import { formatMetric } from './format'
import type { UnsoapedRanking } from './story-schema'

const props = defineProps<{ rows: UnsoapedRanking; label: string }>()

const blocks: Partial<Record<number, { name: string; image: string }>> = {
	44: { name: 'Pine Tree', image: 'block-pine' },
	47: { name: 'Tree', image: 'block-tree' },
	98: { name: 'Grass Square', image: 'block-grass' },
	100: { name: 'Wedge', image: 'block-wedge' },
	101: { name: 'Inside Corner', image: 'block-corner' },
	106: { name: 'Square', image: 'block-square' },
	107: { name: 'Rectangle', image: 'block-rectangle' },
}
const cards = computed(() => props.rows.map(row => ({
	...row,
	block: row.blockId === undefined ? undefined : blocks[row.blockId],
})))
</script>

<template>
	<ol class="block-grid" :aria-label="label">
		<li v-for="(row, index) in cards" :key="row.blockId" data-enter="card" :style="{ '--delay': index * 60 + 'ms' }">
			<span class="place">#{{ row.place }}</span>
			<div class="block-art">
				<img v-if="row.block" :src="`/unsoaped/${row.block.image}.png`" alt="" width="128" height="128" loading="lazy">
				<UIcon v-else name="i-tabler-cube" aria-hidden="true" />
			</div>
			<div class="block-name">
				<strong v-if="row.block">{{ row.block.name }}</strong>
				<span>{{ row.name }}</span>
			</div>
			<p><strong>{{ formatMetric(row.result) }}</strong> placements</p>
		</li>
	</ol>
</template>

<style scoped>
.block-grid {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: clamp(.75rem, 2vw, 1.75rem);
	margin-block: 1rem;
}
li {
	position: relative;
	padding: clamp(.75rem, 2vw, 1.5rem);
	border-radius: 1.25rem;
	background: color-mix(in srgb, currentColor 7%, transparent);
}
.place {
	position: absolute;
	inset: .85rem auto auto .85rem;
	padding: .25rem .65rem;
	color: #fffaf0;
	background: #17131d;
	border-radius: 2rem;
	font-weight: 850;
}
li:first-child .place { color: #17131d; background: #f5c66f; }
.block-art { display: grid; place-items: center; min-height: clamp(8rem, 14vw, 12rem); font-size: 4rem; }
.block-art img { width: min(100%, 9rem); height: auto; filter: drop-shadow(0 .65rem .45rem #17131d22); }
.block-name { display: flex; align-items: baseline; justify-content: space-between; gap: .2rem .6rem; flex-wrap: wrap; }
.block-name strong { font-size: clamp(1.2rem, 2vw, 1.7rem); font-weight: 850; }
.block-name span { font-size: .9rem; font-weight: 650; }
p { margin-top: .6rem; padding-top: .55rem; border-top: 1px solid color-mix(in srgb,currentColor 24%, transparent); font-weight: 600; }
p strong { font-size: clamp(1.4rem, 2.5vw, 2rem); font-weight: 900; }
@media (max-width: 750px) {
	.block-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.block-art { padding-top: 1rem; }
	.block-art img { width: min(100%, 6rem); }
	.place { inset: .55rem auto auto .55rem; font-size: .85rem; }
	.block-name { flex-direction: column; }
	p strong { display: block; }
}
</style>
