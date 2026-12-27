<script setup lang="ts">
import { formatMetric } from './format'
import { splitGameName } from './game-names'
import type { UnsoapedRanking } from './story-schema'

defineProps<{ label: string; rows: UnsoapedRanking; award?: boolean; placesOnly?: boolean }>()
</script>

<template>
	<ol class="ranking-list" :class="{ 'award-ranking': award }" :aria-label="label">
		<li
			v-for="(row, index) in rows"
			data-enter="row"
			:style="{ '--delay': `${(index % 6) * 60}ms` }"
			:key="`${row.to ?? row.name}:${index}`"
			:class="{ winner: row.place === 1, 'level-row': row.image }"
		>
			<span class="rank">
				<UIcon
					v-if="award && row.place === 1"
					name="i-tabler-trophy"
					class="size-6"
					aria-hidden="true"
				/>
				<span :class="{ 'sr-only': award && row.place === 1 }">#{{ row.place }}</span>
			</span>
			<UnsoapedLevelCard
				v-if="row.to && row.image"
				:to="row.to"
				:image="row.image"
				:name="row.name"
			/>
			<strong v-else-if="row.to?.startsWith('/user/')"
				><UnsoapedPlayerName :name="row.name" :to="row.to"
			/></strong>
			<strong v-else
				><NuxtLink v-if="row.to" :to="row.to">{{ row.name }}</NuxtLink
				><span v-else
					>{{ splitGameName(row.name).name
					}}<small v-if="splitGameName(row.name).ids" class="game-id">{{
						splitGameName(row.name).ids
					}}</small></span
				></strong
			>
			<span v-if="!placesOnly" class="ranking-value">
				<NuxtLink v-if="'to' in row.result && row.result.to" :to="row.result.to">{{
					formatMetric(row.result)
				}}</NuxtLink>
				<span v-else>{{ formatMetric(row.result) }}</span>
				<small>{{ row.result.label }}</small></span
			>
		</li>
	</ol>
</template>

<style scoped>
.game-id {
	display: block;
	font-size: 0.75em;
	font-weight: 600;
}
.ranking-list {
	margin-block: 0.15rem 0.5rem;
}
.ranking-list li {
	display: grid;
	align-items: center;
	grid-template-columns: 2rem minmax(0, 1fr) minmax(0, 0.8fr);
	gap: 0.5rem;
	padding-block: 0.52rem;
	overflow-wrap: anywhere;
}
.ranking-list li:not(:has(.ranking-value)) {
	grid-template-columns: 2rem minmax(0, 1fr);
}
.ranking-list .winner {
	font-size: 1.2rem;
}
.award-ranking .winner {
	color: #f5c66f;
}
a {
	text-decoration: underline;
	text-underline-offset: 0.16em;
}
.ranking-list:has(.level-row) {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, max(16rem, 30%)), 1fr));
	gap: 1.5rem;
}
.ranking-list .level-row {
	position: relative;
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 0.75rem;
	border: 0;
}
.level-row .rank {
	position: absolute;
	z-index: 1;
	top: 1.2rem;
	left: 0.7rem;
	padding: 0.3rem 0.65rem;
	border-radius: 2rem;
	background: #17131d;
	color: #fffaf0;
	pointer-events: none;
}
.level-row.winner .rank {
	color: #17131d;
	background: #f5c66f;
}
.level-row .ranking-value {
	text-align: start;
	padding-inline: 0.5rem;
	font-size: clamp(1.25rem, 2.2vw, 2rem);
}
@media (max-width: 750px) {
	.ranking-list:has(.level-row) {
		grid-template-columns: minmax(0, 1fr);
	}
}
.level-row .ranking-value small {
	font-size: 0.9rem;
}
.ranking-value {
	text-align: end;
	font-weight: 800;
}
.ranking-value small {
	display: block;
	font-size: 0.75rem;
	font-weight: 600;
}
.rank {
	font-weight: 850;
	font-variant-numeric: tabular-nums;
}
</style>
