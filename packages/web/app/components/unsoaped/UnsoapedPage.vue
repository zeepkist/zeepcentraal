<script setup lang="ts">
import { decodeRecap } from './decode'

const props = defineProps<{ steamId?: string }>()
const route = useRoute()
const { data, error } = await useFetch('/api/unsoaped', {
	query: { year: route.query.year, steamId: props.steamId },
})
const recap = computed(() => data.value ? decodeRecap(data.value, props.steamId) : undefined)
if (import.meta.server && error.value) setResponseStatus(error.value.statusCode ?? 502)
useSeoMeta({
	title: () => {
	const story = recap.value?.story
	return story ? `${story.story === 'player' ? story.player.name : 'Zeepkist'} Unsoaped ${story.year}` : 'Recap unavailable'
	},
	robots: 'noindex',
})
</script>

<template>
	<UnsoapedStory v-if="recap" :story="recap.story" :tracks="recap.tracks" />
	<main v-else class="grid min-h-dvh place-content-center gap-6 p-8 text-center">
		<h1 class="text-6xl font-black tracking-tighter text-[#e5ff55]">Recap unavailable.</h1>
		<p v-if="error?.statusCode !== 404">Could not load this recap. Try again later.</p>
		<p v-else-if="steamId">There’s no recap for this player.</p>
		<p v-else>No recap has been published for this year.</p>
		<NuxtLink v-if="steamId" class="underline" :to="{path: '/unsoaped', query: route.query}">Community recap</NuxtLink>
		<NuxtLink v-if="steamId" class="underline" :to="{path: '/unsoaped/me', query: route.query}">Player recap</NuxtLink>
	</main>
</template>
