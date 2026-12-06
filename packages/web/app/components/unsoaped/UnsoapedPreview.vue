<script setup lang="ts">
import { createLocalPlaylist, downloadPlaylist } from '~/utils/playlist'
import { steamWorkshopItemUrl } from '~/utils/steamWorkshop'
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ preview: Extract<UnsoapedBlock, { type: 'preview' }> }>()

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
		<section v-for="item in preview.items" :key="item.title" class="preview-item">
			<h4>{{ item.title }}</h4>
			<div class="preview-panels">
				<section v-for="panel in item.panels" :key="panel.label" class="preview-panel">
					<h5>{{ panel.label }}</h5>
					<UnsoapedMetrics :metrics="panel.metrics" />
				</section>
			</div>
			<NuxtLink v-if="item.live" class="preview-link" :to="item.live">Open live results on ZeepCentraal</NuxtLink>
		</section>
		<UnsoapedReplay v-if="preview.replay" v-bind="preview.replay" />
		<section v-if="preview.playlist" class="playlist">
			<h4>Play these Track of the Day picks</h4>
			<div class="playlist-photos">
				<UnsoapedArt art="track" photo />
				<UnsoapedArt art="track" photo alternate />
			</div>
			<ul class="playlist-links">
				<li v-for="level in preview.playlist" :key="level.WorkshopID">
					<a class="preview-link" :href="steamWorkshopItemUrl(String(level.WorkshopID))">{{ level.Name }} on Steam Workshop</a>
				</li>
			</ul>
			<button type="button" class="download-playlist" @click="exportPlaylist">
				<UIcon name="i-tabler-download" aria-hidden="true" />
				Download featured playlist (.zeeplist)
			</button>
		</section>
	</div>
</template>

<style scoped>
.preview-item h4, .playlist h4 { font-size: clamp(1.4rem, 3vw, 2rem); font-weight: 850; }
.preview-panels { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,14rem),1fr)); gap: 1.5rem; margin-block: 1rem; }
.preview-panel h5 { margin-bottom: .55rem; font-size: .85rem; font-weight: 750; text-transform: uppercase; letter-spacing: .06em; }
.playlist { margin-top: 2rem; }
.playlist-photos { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,16rem),1fr)); gap: .8rem; margin-block: .85rem; }
.playlist-links { display: flex; flex-wrap: wrap; gap: .4rem 1rem; }
.preview-link { display: inline-block; font-weight: 750; text-decoration: underline; text-underline-offset: .2em; }
.download-playlist { display: flex; align-items: center; gap: .5rem; cursor: pointer; margin-top: 1rem; padding: .65rem .85rem; background: var(--scene-fg); color: var(--scene-bg); font-weight: 800; }
</style>
