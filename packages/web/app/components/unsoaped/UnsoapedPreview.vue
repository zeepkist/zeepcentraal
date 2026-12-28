<script setup lang="ts">
import { createLocalPlaylist } from '~/utils/playlist'
import { downloadPlaylist } from '~/utils/playlistDownload'

import type { FeaturedTrack } from './featured-tracks'
import type { UnsoapedBlock } from './story-schema'

const year = inject<number>('unsoapedYear')
const featuredTracks = inject<FeaturedTrack[]>('unsoapedTracks', [])
const props = defineProps<{ preview: Extract<UnsoapedBlock, { type: 'preview' }> }>()
const roundCards = computed(
	() => props.preview.id.startsWith('super-league-') && props.preview.id.endsWith('-rounds'),
)
const eventGroups = computed(() =>
	Object.entries(
		Object.groupBy(
			featuredTracks.filter(({ workshopId }) =>
				props.preview.playlist?.some((level) => level.WorkshopID === workshopId),
			),
			({ eventType }) => eventType,
		),
	),
)

function exportPlaylist(ranked: boolean) {
	const levels = ranked ? props.preview.rankedPlaylist : props.preview.playlist
	if (!levels) return
	const playlist = createLocalPlaylist()
	playlist.name = `Zeepkist Unsoaped ${year}${ranked ? ' - Featured Levels' : ''}`
	playlist.levels = levels
	downloadPlaylist(playlist)
}
</script>

<template>
	<div class="preview-content">
		<div
			class="preview-items"
			:class="{
				'season-grid': preview.kind === 'seasons',
				'round-grid': roundCards,
				'track-previews':
					preview.items.length > 1 &&
					(preview.kind === 'tracks' ||
						(preview.kind === 'events' && !preview.playlist) ||
						preview.ranked),
				'ranked-grid': preview.ranked,
			}"
		>
			<section
				v-for="(item, index) in preview.items"
				data-enter="card"
				:style="{ '--delay': `${(index % 3) * 60}ms` }"
				:key="`${item.to ?? item.title}-${index}`"
				class="preview-item"
				:class="{
					'creator-card': preview.kind === 'players' && preview.ranked,
					'single-track': item.image && preview.items.length === 1,
				}"
			>
				<p v-if="roundCards" class="round-number">{{ item.panels[0]?.label }}</p>
				<h4>
					<span v-if="preview.ranked && preview.kind === 'players'" class="creator-name">
						<span>#{{ index + 1 }}</span>
						<UnsoapedPlayerName :name="item.title" :to="item.to" />
					</span>
					<UnsoapedLevelCard
						v-else-if="item.to && (item.image || item.event)"
						:place="
							preview.id === 'award-winning-tracks'
								? 1
								: preview.ranked
									? index + 1
									: undefined
						"
						:name="item.title"
						:to="item.to"
						:image="item.image"
						:author="item.author"
					/>
					<NuxtLink v-else-if="item.to" class="preview-link" :to="item.to">{{
						item.title
					}}</NuxtLink>
					<span v-else>{{ item.title }}</span>
				</h4>
				<div class="preview-panels">
					<section v-for="panel in item.panels" :key="panel.label" class="preview-panel">
						<h5 v-if="!roundCards && (!preview.ranked || preview.kind === 'events')">
							{{ panel.label }}
						</h5>
						<UnsoapedMetrics :metrics="panel.metrics" :grouped="preview.ranked" />
					</section>
				</div>
				<NuxtLink v-if="item.event" class="preview-link" :to="item.event"
					>View event leaderboard</NuxtLink
				>
				<NuxtLink
					v-if="item.live && item.live !== item.to"
					class="preview-link"
					:to="item.live"
					>{{
						preview.kind === 'ghosts'
							? 'Open replay'
							: 'Open live results on ZeepCentraal'
					}}</NuxtLink
				>
			</section>
		</div>

		<button
			v-if="preview.rankedPlaylist"
			type="button"
			class="download-playlist mt-6"
			@click="exportPlaylist(true)"
		>
			<UIcon name="i-tabler-download" aria-hidden="true" />
			Download featured playlist (.zeeplist)
		</button>

		<section v-if="preview.playlist" class="playlist">
			<div class="playlist-heading">
				<div>
					<h4>Play the most-entered events</h4>
				</div>
				<button type="button" class="download-playlist" @click="exportPlaylist(false)">
					<UIcon name="i-tabler-download" aria-hidden="true" />
					Download featured playlist (.zeeplist)
				</button>
			</div>
			<section
				v-for="[eventType, tracks] in eventGroups"
				:key="eventType"
				class="playlist-group"
			>
				<h5>{{ eventType }}</h5>
				<ul class="playlist-photos">
					<li
						v-for="(track, index) in tracks"
						data-enter="card"
						:style="{ '--delay': `${(index % 3) * 60}ms` }"
						:key="track.workshopId"
					>
						<UnsoapedLevelCard
							:name="track.name"
							:to="track.to"
							:image="track.image"
							:author="track.author"
							:author-steam-id="track.authorSteamId"
						>
							<NuxtLink
								class="event-results"
								:to="track.event"
								:aria-label="`Event results for ${track.name}, ${track.entrants} entries`"
							>
								<span
									><strong>{{ track.entrants }}</strong> entries</span
								>
								<span
									>Event results
									<UIcon name="i-tabler-arrow-right" aria-hidden="true"
								/></span>
							</NuxtLink>
						</UnsoapedLevelCard>
					</li>
				</ul>
			</section>
		</section>
	</div>
</template>

<style scoped>
.track-previews {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, max(16rem, 30%)), 1fr));
	gap: 1rem;
}
.preview-item {
	min-width: 0;
}
.preview-panels {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
	gap: 1.5rem;
	margin-block: 1rem;
}
.track-previews .preview-panels {
	padding-inline: 0.5rem;
}
.single-track {
	display: grid;
	align-content: center;
	grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
	column-gap: clamp(1.5rem, 5vw, 5rem);
}
.single-track h4 {
	grid-row: 1 / span 2;
	align-self: center;
}
.single-track .preview-panels {
	align-self: end;
}
.single-track > a {
	justify-self: start;
	align-self: start;
}
@media (max-width: 750px) {
	.single-track {
		display: block;
	}
	.playlist .playlist-photos {
		grid-template-columns: minmax(0, 1fr);
	}
}
.preview-item h4,
.playlist h4 {
	font-size: clamp(1.4rem, 3vw, 2rem);
	font-weight: 850;
	overflow-wrap: anywhere;
}
.preview-panel h5 {
	margin-bottom: 0.55rem;
	font-size: 0.85rem;
	font-weight: 750;
	text-transform: uppercase;
	letter-spacing: 0.06em;
}
.season-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
	gap: 1rem;
}
.season-grid:has(> :nth-child(4)) {
	grid-template-columns: repeat(auto-fit, minmax(min(100%, max(19rem, 45%)), 1fr));
}
.season-grid .preview-panels {
	margin: 0.75rem 0 0;
}
.season-grid :deep(.metric-grid:has(.block)) {
	grid-template-columns: minmax(0, 1fr);
}
.season-grid .preview-item,
.round-grid .preview-item {
	padding: clamp(1rem, 2vw, 2rem);
	border-radius: 1.4rem;
	background: color-mix(in srgb, var(--scene-fg) 9%, var(--scene-bg));
}
.round-number {
	font-weight: 800;
	text-transform: uppercase;
	letter-spacing: 0.07em;
	margin-bottom: 0.5rem;
}
.round-grid .preview-panels {
	padding: 0;
	margin-bottom: 0;
}
.round-grid :deep(.metric-grid) {
	grid-template-columns: repeat(2, minmax(0, 1fr));
}
.round-grid :deep(.metric-grid > div:nth-child(3)) {
	grid-column: 1 / -1;
}
.round-grid :deep(.metric-grid dd) {
	font-size: clamp(1.35rem, 2.4vw, 2.25rem);
}
.playlist {
	margin-top: clamp(3rem, 8vw, 7rem);
	padding-top: 2rem;
}
.playlist-heading {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: center;
	gap: 1rem;
}
.playlist-heading h4 {
	font-size: clamp(1.75rem, 3.4vw, 3rem);
	line-height: 1.06;
	text-wrap: balance;
	margin-bottom: 0.5rem;
}
.playlist-photos {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, max(16rem, 30%)), 1fr));
	gap: 1.5rem;
	margin-block: 0.85rem;
}
.playlist-group {
	margin-block: 2rem;
}
.playlist-group h5 {
	font-size: 1.15rem;
	font-weight: 800;
}
.playlist-photos li {
	display: flex;
	min-width: 0;
}
.playlist-photos .level-card {
	display: flex;
	flex-direction: column;
}
.event-results {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 0.5rem;
	margin: auto clamp(0.75rem, 4cqi, 1.4rem) 0;
	padding-block: 0.85rem;
	font-size: 0.95rem;
	text-decoration: none;
}
.event-results strong {
	font-size: 1.3rem;
}
.event-results > span:last-child {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	color: var(--scene-accent);
	font-weight: 800;
}
.event-results:is(:hover, :focus-visible) > span:last-child {
	text-decoration: underline;
	text-underline-offset: 0.2em;
}
.preview-link {
	display: inline-block;
	font-weight: 750;
	text-decoration: underline;
	text-underline-offset: 0.2em;
}
.download-playlist {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	cursor: pointer;
	border-radius: 0.75rem;
	padding: 0.65rem 0.85rem;
	background: var(--scene-fg);
	color: var(--scene-bg);
	font-weight: 800;
}

.creator-name {
	display: grid;
	grid-template-columns: auto minmax(0, 1fr);
	gap: 0.6rem;
	align-items: center;
}
.ranked-grid {
	gap: 1.5rem;
}
.ranked-grid :deep(.metric-grid dd) {
	font-size: clamp(1.25rem, 2.2vw, 2rem);
}
.ranked-grid .preview-panels {
	margin: 0.85rem 0 0;
}
.ranked-grid .preview-link {
	margin: 0.85rem 0.5rem 0;
}
.ranked-grid :deep(.metric-grid) {
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
}
</style>
