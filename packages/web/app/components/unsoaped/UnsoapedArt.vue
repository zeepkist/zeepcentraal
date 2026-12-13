<script setup lang="ts">
import type { FeaturedTrack, TrackPhoto } from './featured-tracks'
import type { UnsoapedChapter } from './story-schema'

const featuredTracks = inject<FeaturedTrack[]>('unsoapedTracks', [])
const props = defineProps<{ art: Exclude<UnsoapedChapter['art'], 'medals' | 'none'>; photo?: boolean; alternate?: boolean; eager?: boolean; track?: TrackPhoto }>()
const track = computed(() => props.track ?? featuredTracks[props.alternate ? 1 : 0])
</script>

<template>
	<UnsoapedLevelCard
		v-if="photo && track"
		:name="track.name"
		:to="track.to"
		:image="track.image"
		:author="track.author"
		:author-steam-id="track.authorSteamId"
		:eager="eager"
	/>
	<div v-else class="scene-art" aria-hidden="true">
		<UIcon v-if="art === 'speed'" name="i-tabler-steering-wheel" class="scene-icon" />
		<UIcon v-else-if="art === 'blocks'" name="i-tabler-blocks" class="scene-icon" />
		<UIcon v-else-if="art === 'podium'" name="i-tabler-trophy" class="scene-icon" />
		<UIcon v-else name="i-tabler-flag-check" class="scene-icon" />
	</div>
</template>

<style scoped>
.scene-art { display: grid; place-items: center; width: 100%; color: var(--scene-fg); }
.scene-icon { width: min(31vw, 19rem); height: min(31vw, 19rem); opacity: .8; }
</style>
