<script setup lang="ts">
import { formatMetric } from './format'
import { splitGameName } from './game-names'
import type { UnsoapedRanking } from './story-schema'

defineProps<{ rows: UnsoapedRanking; label: string }>()

const failedImages = shallowRef(new Set<number>())
function imageFailed(id: number) {
	failedImages.value = new Set([...failedImages.value, id])
}
</script>

<template>
	<ol class="block-grid" :aria-label="label">
		<li v-for="(row, index) in rows" :key="row.blockId" data-enter="card" :style="{ '--delay': index * 60 + 'ms' }">
			<span class="place">#{{ row.place }}</span>
			<div class="block-art">
				<img v-if="row.blockId !== undefined && !failedImages.has(row.blockId)" :src="`https://cdn.zeepki.st/assets/blocks/${row.blockId}.avif`" alt="" width="128" height="128" loading="lazy" @error="imageFailed(row.blockId)">
				<UIcon v-else name="i-tabler-cube" aria-hidden="true" />
			</div>
			<div class="block-name">
				<strong>{{ splitGameName(row.name).name }}</strong>
				<span>{{ splitGameName(row.name).ids }}</span>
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
