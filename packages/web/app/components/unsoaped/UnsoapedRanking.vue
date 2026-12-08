<script setup lang="ts">
import { formatMetric } from './format'
import type { UnsoapedRanking } from './story-schema'

defineProps<{ label: string; rows: UnsoapedRanking; award?: boolean }>()
</script>

<template>
	<ol class="ranking-list" :class="{ 'award-ranking': award }" :aria-label="label">
		<li v-for="row in rows" :key="row.name" :class="{ winner: row.place === 1 }">
			<span class="rank">
				<UIcon v-if="award && row.place === 1" name="i-tabler-trophy" class="size-6" aria-hidden="true" />
				<span :class="{ 'sr-only': award && row.place === 1 }">#{{ row.place }}</span>
			</span>
			<strong><NuxtLink v-if="row.to" :to="row.to" :class="{ 'level-link': row.image }"><img v-if="row.image" :src="row.image" width="192" height="108" loading="lazy" alt="" class="level-thumbnail">{{ row.name }}</NuxtLink><span v-else>{{ row.name }}</span></strong>
			<span class="ranking-value">
				<NuxtLink v-if="'to' in row.result && row.result.to" :to="row.result.to">{{ formatMetric(row.result) }}</NuxtLink>
				<span v-else>{{ formatMetric(row.result) }}</span>
				<small>{{ row.result.label }}</small></span>
		</li>
	</ol>
</template>

<style scoped>
.ranking-list { margin-block: .15rem .5rem; }
.ranking-list li { display: grid; align-items: center; grid-template-columns: 2rem minmax(0,1fr) minmax(0,.8fr); gap: .5rem; border-top: 1px solid color-mix(in srgb,currentColor 28%,transparent); padding-block: .52rem; overflow-wrap: anywhere; }
.ranking-list .winner { font-size: 1.2rem; }
.award-ranking .winner { color: #f5c66f; }
a { text-decoration: underline; text-underline-offset: .16em; }
.level-link { display: flex; align-items: center; flex-wrap: wrap; gap: .6rem; }
.level-thumbnail { width: min(7rem, 100%); aspect-ratio: 16 / 9; object-fit: cover; }
.ranking-value { text-align: end; font-weight: 800; }
.ranking-value small { display: block; font-size: .75rem; font-weight: 600; }
.rank { font-weight: 850; font-variant-numeric: tabular-nums; }

@supports (animation-timeline: view()) {
	@media (prefers-reduced-motion: no-preference) {
		.ranking-list li {
			animation: ranking-arrive linear both;
			animation-timeline: view();
			animation-range: cover 5% cover 38%;
		}
		.ranking-list li:focus-within { animation: none; }
	}
}
@keyframes ranking-arrive {
	from { transform: translate3d(-.75rem, 0, 0); opacity: .7; }
	to { transform: none; opacity: 1; }
}
</style>
