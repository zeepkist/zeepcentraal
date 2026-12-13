<script setup lang="ts">
import { createLocalPlaylist, downloadPlaylist } from '~/utils/playlist'
import type { FeaturedTrack } from './featured-tracks'
import type { UnsoapedBlock } from './story-schema'

const year = inject<number>('unsoapedYear')
const featuredTracks = inject<FeaturedTrack[]>('unsoapedTracks', [])
const props = defineProps<{ preview: Extract<UnsoapedBlock, { type: 'preview' }> }>()
const eventGroups = computed(() => Object.entries(Object.groupBy(
	featuredTracks.filter(({ workshopId }) => props.preview.playlist?.some((level) => level.WorkshopID === workshopId)),
	({ eventType }) => eventType,
)))

function exportPlaylist() {
	if (!props.preview.playlist) return
	const playlist = createLocalPlaylist()
	playlist.name = `Zeepkist Unsoaped ${year}`
	playlist.levels = props.preview.playlist
	downloadPlaylist(playlist)
}
</script>

<template>
	<div class="preview-content">
		<UnsoapedMetrics v-if="preview.metrics" :metrics="preview.metrics" />
		<div class="preview-items" :class="{ 'track-previews': preview.items.length > 1 && (preview.kind === 'tracks' || preview.ranked), 'ranked-tracks': preview.ranked }">
			<section v-for="(item, index) in preview.items" data-enter="card" :style="{ '--delay': index % 3 * 60 + 'ms' }" :key="item.to ?? item.title" class="preview-item" :class="{ 'single-track': item.image && preview.items.length === 1 }">
				<h4>
					<UnsoapedLevelCard v-if="item.to && item.image" :place="preview.ranked ? index + 1 : undefined" :name="item.title" :to="item.to" :image="item.image" />
					<NuxtLink v-else-if="item.to" class="preview-link" :to="item.to">{{ item.title }}</NuxtLink>
					<span v-else>{{ item.title }}</span>
				</h4>
				<div class="preview-panels">
					<section v-for="panel in item.panels" :key="panel.label" class="preview-panel">
						<h5 v-if="!preview.ranked">{{ panel.label }}</h5>
						<UnsoapedMetrics :metrics="panel.metrics" :grouped="preview.ranked" />
					</section>
				</div>
				<NuxtLink v-if="item.live && item.live !== item.to" class="preview-link" :to="item.live">{{ preview.kind === 'ghosts' ? 'Open replay' : 'Open live results on ZeepCentraal' }}</NuxtLink>
			</section>
		</div>

		<section v-if="preview.playlist" class="playlist">
			<div class="playlist-heading">
				<div>
					<h4>Play the most-entered event levels</h4>
					<p>The two levels with the most entries in each {{ year }} event series.</p>
				</div>
				<button type="button" class="download-playlist" @click="exportPlaylist">
					<UIcon name="i-tabler-download" aria-hidden="true" />
					Download featured playlist (.zeeplist)
				</button>
			</div>
			<section v-for="[eventType, tracks] in eventGroups" :key="eventType" class="playlist-group">
				<h5>{{ eventType }}</h5>
				<ul class="playlist-photos">
					<li v-for="(track, index) in tracks" data-enter="card" :style="{ '--delay': index % 3 * 60 + 'ms' }" :key="track.workshopId">
						<UnsoapedLevelCard
							:name="track.name"
							:to="track.to"
							:image="track.image"
							:author="track.author"
							:author-steam-id="track.authorSteamId"
						>
							<NuxtLink class="event-results" :to="track.event" :aria-label="`Event results for ${track.name}, ${track.entrants} entries`">
								<span><strong>{{ track.entrants }}</strong> entries</span>
								<span>Event results <UIcon name="i-tabler-arrow-right" aria-hidden="true" /></span>
							</NuxtLink>
						</UnsoapedLevelCard>
					</li>
				</ul>
			</section>
		</section>
	</div>
</template>

<style scoped>
.track-previews { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,max(16rem,30%)),1fr)); gap: 1rem; }
.preview-item { min-width: 0; }
.track-previews .preview-panels { padding-inline: .5rem; }
.single-track { display: grid; align-content: center; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); column-gap: clamp(1.5rem, 5vw, 5rem); }
.single-track h4 { grid-row: 1 / span 2; align-self: center; }
.single-track .preview-panels { align-self: end; }
.single-track > a { justify-self: start; align-self: start; }
@media (max-width: 750px) {
	.single-track { display: block; }
	.playlist .playlist-photos { grid-template-columns: minmax(0,1fr); }
}
.preview-item h4, .playlist h4 { font-size: clamp(1.4rem, 3vw, 2rem); font-weight: 850; overflow-wrap: anywhere; }
.preview-panels { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,14rem),1fr)); gap: 1.5rem; margin-block: 1rem; }
.preview-panel h5 { margin-bottom: .55rem; font-size: .85rem; font-weight: 750; text-transform: uppercase; letter-spacing: .06em; }
.playlist { margin-top: clamp(3rem, 8vw, 7rem); border-top: 1px solid color-mix(in srgb,currentColor 34%,transparent); padding-top: 2rem; }
.playlist-heading { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 1rem; }
.playlist-heading h4 { font-size: clamp(1.75rem, 3.4vw, 3rem); line-height: 1.06; text-wrap: balance; margin-bottom: .5rem; }
.playlist-photos { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,max(16rem,30%)),1fr)); gap: 1.5rem; margin-block: .85rem; }
.playlist-group { margin-block: 2rem; }
.playlist-group h5 { font-size: 1.15rem; font-weight: 800; }
.playlist-photos li { display: flex; min-width: 0; }
.playlist-photos .level-card { display: flex; flex-direction: column; }
.event-results {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: .5rem;
	margin: auto clamp(.75rem, 4cqi, 1.4rem) 0;
	padding-block: .85rem;
	border-top: 1px solid #fffaf038;
	font-size: .95rem;
	text-decoration: none;
}
.event-results strong { font-size: 1.3rem; }
.event-results > span:last-child { display: inline-flex; align-items: center; gap: .4rem; color: var(--scene-accent); font-weight: 800; }
.event-results:is(:hover, :focus-visible) > span:last-child { text-decoration: underline; text-underline-offset: .2em; }
.preview-link { display: inline-block; font-weight: 750; text-decoration: underline; text-underline-offset: .2em; }
.download-playlist { display: flex; align-items: center; gap: .5rem; cursor: pointer; border-radius: .75rem; padding: .65rem .85rem; background: var(--scene-fg); color: var(--scene-bg); font-weight: 800; }

.ranked-tracks { margin-block: 1.5rem; gap: 1.5rem; }
.ranked-tracks .preview-panels { margin: .85rem 0 0; }
.ranked-tracks .preview-link { margin: .85rem .5rem 0; }
.ranked-tracks :deep(.metric-grid) { grid-template-columns: repeat(auto-fit,minmax(min(100%,7rem),1fr)); }
.ranked-tracks :deep(.metric-grid dd) { font-size: clamp(1.5rem, 3vw, 2.25rem); }
@media (min-width: 751px) {
	.track-previews.ranked-tracks { grid-template-columns: repeat(4, minmax(0, 1fr)); max-width: clamp(38rem, 85svh, 60rem); margin-inline: auto; }
	.ranked-tracks .preview-item { grid-column: span 2; }
	.ranked-tracks .preview-item:first-child { grid-column: 2 / span 2; }
}
@media (min-width: 360px) and (max-width: 750px) {
	.preview-content .track-previews.ranked-tracks { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.5rem .75rem; }
	.ranked-tracks .preview-item:first-child { grid-column: 1 / -1; width: 80%; justify-self: center; }
	.ranked-tracks .preview-panels { padding-inline: .2rem; }
	.ranked-tracks .preview-item:not(:first-child) :deep(.level-caption) { gap: .3rem; padding: .6rem; font-size: .92rem; }
	.ranked-tracks :deep(.metric-grid dd) { font-size: 1.35rem; }
}
</style>
