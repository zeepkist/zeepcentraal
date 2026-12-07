<script setup lang="ts">
import { MEDALS } from '~/utils/medals'
import { featuredTracks, type TrackPhoto } from './featured-tracks'
import type { UnsoapedChapter } from './story-schema'

const props = defineProps<{ art: UnsoapedChapter['art']; photo?: boolean; alternate?: boolean; eager?: boolean; track?: TrackPhoto }>()
const track = computed(() => props.track ?? featuredTracks[props.alternate ? 1 : 0])
</script>

<template>
	<figure v-if="photo" class="feature-photo">
		<NuxtLink :to="track.to" class="feature-image-link" :aria-label="track.name" tabindex="-1">
			<img :src="track.image" width="640" height="360" alt="" class="feature-image" :loading="eager ? 'eager' : 'lazy'">
		</NuxtLink>
		<figcaption>
			<span class="feature-identity">
				<NuxtLink :to="track.to"><strong>{{ track.name }}</strong></NuxtLink>
				<span v-if="track.author && track.authorSteamId">by <NuxtLink :to="`/user/${track.authorSteamId}`">{{ track.author }}</NuxtLink></span>
			</span>
			<UIcon name="i-tabler-arrow-up-right" class="size-6" aria-hidden="true" />
		</figcaption>
	</figure>
	<div v-else-if="art !== 'none'" class="scene-art" aria-hidden="true">
		<div v-if="art === 'medals'" class="medal-line">
			<img v-for="medal in MEDALS" :key="medal.key" :src="medal.src" width="112" height="112" alt="" loading="lazy">
		</div>
		<UIcon v-else-if="art === 'speed'" name="i-tabler-steering-wheel" class="scene-icon" />
		<UIcon v-else-if="art === 'blocks'" name="i-tabler-blocks" class="scene-icon" />
		<UIcon v-else-if="art === 'podium'" name="i-tabler-trophy" class="scene-icon" />
		<UIcon v-else name="i-tabler-flag-check" class="scene-icon" />
	</div>
</template>

<style scoped>
.feature-photo {
	margin: 0;
	background: #17131d;
	color: #fffaf0;
	overflow: hidden;
}
.feature-image-link { display: block; }
.feature-image { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; background: #30243f; }
.feature-photo figcaption {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
	padding: clamp(.85rem, 3vw, 1.4rem);
}
.feature-identity { display: flex; flex-direction: column; }
.feature-identity a:hover, .feature-identity a:focus-visible { text-decoration: underline; text-underline-offset: .18em; }
.feature-identity strong { font-size: clamp(1.05rem,2.4vw,1.45rem); }
.feature-identity span { font-size: .85rem; }
.scene-art { display: grid; place-items: center; width: 100%; color: var(--scene-fg); }
.scene-icon { width: min(31vw, 19rem); height: min(31vw, 19rem); opacity: .8; }
.medal-line { display: grid; width: min(100%, 24rem); grid-template-columns: repeat(3,minmax(0,1fr)); gap: .75rem; }
.medal-line img { width: 100%; object-fit: contain; }
</style>
