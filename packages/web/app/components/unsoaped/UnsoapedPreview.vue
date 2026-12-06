<script setup lang="ts">
import type { UnsoapedBlock } from '#shared/unsoaped/schema'
import { createLocalPlaylist, downloadPlaylist } from '~/utils/playlist'
import { steamWorkshopItemUrl } from '~/utils/steamWorkshop'

const props = defineProps<{ preview: Extract<UnsoapedBlock, { type: 'preview' }> }>()
const open = shallowRef(false)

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
		<details v-for="item in preview.items" :key="item.title" class="preview-detail" @toggle="open = ($event.currentTarget as HTMLDetailsElement).open">
			<summary>{{ item.title }}</summary>
			<div v-for="panel in item.panels" :key="panel.label" class="preview-panel">
				<h4>{{ panel.label }}</h4>
				<UnsoapedMetrics :metrics="panel.metrics" />
			</div>
			<UnsoapedReplay v-if="open && preview.replay" v-bind="preview.replay" />
			<NuxtLink v-if="item.live" class="preview-link" :to="item.live">Open live results on ZeepCentraal</NuxtLink>
		</details>
		<div v-if="preview.playlist" class="playlist">
			<p>Play real Track of the Day picks in Zeepkist.</p>
			<ul>
				<li v-for="level in preview.playlist" :key="level.WorkshopID">
					<a class="preview-link" :href="steamWorkshopItemUrl(String(level.WorkshopID))">{{ level.Name }} on Steam Workshop</a>
				</li>
			</ul>
			<button type="button" class="preview-link" @click="exportPlaylist">Download featured playlist (.zeeplist)</button>
		</div>
	</div>
</template>

<style scoped>
.preview-detail { border-bottom: 1px solid currentColor; padding-block: .65rem; }
.preview-detail summary { cursor: pointer; font-weight: 850; }
.preview-panel { margin-block: 1rem; }
.preview-panel h4 { margin-bottom: .4rem; font-size: .72rem; font-weight: 800; text-transform: uppercase; letter-spacing: .08em; }
.playlist { margin-top: 1rem; }
.preview-link { cursor: pointer; display: inline-block; font-weight: 750; margin-top: .6rem; text-decoration: underline; text-underline-offset: .2em; }
</style>
