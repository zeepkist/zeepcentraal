<script setup lang="ts">
import { unsoapedFixture } from '~/components/unsoaped/story-content'

definePageMeta({ layout: 'unsoaped', key: (route) => route.path })
const route = useRoute()
const found = route.params.steamid === unsoapedFixture.player.player.steamId

if (!found && import.meta.server) setResponseStatus(404)
useSeoMeta({ title: found ? `${unsoapedFixture.player.player.name} Unsoaped 2026` : 'Recap unavailable', description: 'Explore the featured player’s racing, building and competition statistics.', robots: 'noindex' })
</script>

<template>
	<UnsoapedStory v-if="found" :story="unsoapedFixture.player" />
	<main v-else class="grid min-h-dvh place-content-center gap-6 p-8 text-center">
		<p class="text-sm font-bold uppercase tracking-widest">Zeepkist Unsoaped · Snapshot</p>
		<h1 class="text-6xl font-black tracking-tighter text-[#e5ff55]">Recap unavailable.</h1>
		<p>There’s no recap for this SteamID.</p>
		<nav aria-label="Unsoaped recaps" class="flex flex-wrap justify-center gap-5">
			<NuxtLink class="underline" to="/unsoaped">Community recap</NuxtLink>
			<NuxtLink class="underline" to="/unsoaped/me">Player recap</NuxtLink>
		</nav>
	</main>
</template>
