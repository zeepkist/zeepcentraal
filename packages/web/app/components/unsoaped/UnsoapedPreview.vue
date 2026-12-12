<script setup lang="ts">
import { createLocalPlaylist, downloadPlaylist } from '~/utils/playlist'
import { steamWorkshopItemUrl } from '~/utils/steamWorkshop'
import { featuredTracks } from './featured-tracks'
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ preview: Extract<UnsoapedBlock, { type: 'preview' }> }>()
const eventGroups = computed(() => Object.entries(Object.groupBy(
	featuredTracks.filter(({ workshopId }) => props.preview.playlist?.some((level) => level.WorkshopID === workshopId)),
	({ eventType }) => eventType,
)))

function exportPlaylist() {
	if (!props.preview.playlist) return
	const playlist = createLocalPlaylist()
	playlist.name = 'Zeepkist Unsoaped 2026'
	playlist.levels = props.preview.playlist
	downloadPlaylist(playlist)
}
</script>

<template>
	<div class="preview-content">
		<div class="preview-items" :class="{ 'track-previews': preview.items.length > 1 && preview.kind === 'tracks' }">
			<section v-for="(item, index) in preview.items" data-enter="card" :style="{ '--delay': index % 3 * 60 + 'ms' }" :key="item.title" class="preview-item" :class="{ 'single-track': item.image && preview.items.length === 1 }">
				<h4>
					<UnsoapedLevelCard v-if="item.to && item.image" :name="item.title" :to="item.to" :image="item.image" />
					<NuxtLink v-else-if="item.to" class="preview-link" :to="item.to">{{ item.title }}</NuxtLink>
					<span v-else>{{ item.title }}</span>
				</h4>
				<div class="preview-panels">
					<section v-for="panel in item.panels" :key="panel.label" class="preview-panel">
						<h5>{{ panel.label }}</h5>
						<UnsoapedMetrics :metrics="panel.metrics" />
					</section>
				</div>
				<NuxtLink v-if="item.live && item.live !== item.to" class="preview-link" :to="item.live">{{ preview.kind === 'ghosts' ? 'Open replay' : 'Open live results on ZeepCentraal' }}</NuxtLink>
			</section>
		</div>

		<section v-if="preview.playlist" class="playlist">
			<h4>Play the most-entered event tracks</h4>
			<p>The two tracks with the most entries in each 2026 event series, available on Steam Workshop.</p>
			<section v-for="[eventType, tracks] in eventGroups" :key="eventType" class="playlist-group">
				<h5>{{ eventType }}</h5>
				<ul class="playlist-photos">
					<li v-for="(track, index) in tracks" data-enter="card" :style="{ '--delay': index % 3 * 60 + 'ms' }" :key="track.workshopId">
						<UnsoapedArt art="track" photo :track="track" />
						<div class="playlist-links">
							<NuxtLink class="preview-link" :to="track.event">{{ track.entrants }} entries · Event results</NuxtLink>
							<a class="preview-link" :href="steamWorkshopItemUrl(String(track.workshopId))">Steam Workshop</a>
						</div>
					</li>
				</ul>
			</section>
			<button type="button" class="download-playlist" @click="exportPlaylist">
				<UIcon name="i-tabler-download" aria-hidden="true" />
				Download featured playlist (.zeeplist)
			</button>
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
.playlist { margin-top: 2rem; }
.playlist-photos { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,max(16rem,30%)),1fr)); gap: 1.5rem; margin-block: .85rem; }
.playlist-group { margin-block: 1.25rem; }
.playlist-group h5 { font-size: 1.15rem; font-weight: 800; }
.playlist-links { display: flex; flex-wrap: wrap; gap: .25rem .85rem; margin-top: .75rem; padding-inline: .5rem; }
.preview-link { display: inline-block; font-weight: 750; text-decoration: underline; text-underline-offset: .2em; }
.download-playlist { display: flex; align-items: center; gap: .5rem; cursor: pointer; margin-top: 1rem; padding: .65rem .85rem; background: var(--scene-fg); color: var(--scene-bg); font-weight: 800; }

</style>
