<script setup lang="ts">
definePageMeta({ layout: 'unsoaped' })
const session = useSessionStore()
const route = useRoute()
const { login } = useAccountActions()
useSeoMeta({ title: 'Your Zeepkist Unsoaped', robots: 'noindex' })
watchEffect(() => {
	if (import.meta.client && session.user?.steamId)
		void navigateTo({ path: `/unsoaped/${session.user.steamId}`, query: route.query, hash: route.hash }, { replace: true })
})
</script>

<template>
	<main class="grid min-h-dvh place-content-center gap-6 p-8 text-center">
		<h1 class="text-6xl font-black tracking-tighter text-[#e5ff55]">Your Zeepkist Unsoaped</h1>
		<button type="button" v-if="session.resolved && !session.user" class="underline" @click="login('steam')">Sign in with Steam</button>
		<NuxtLink class="underline" :to="{path: '/unsoaped', query: route.query}">Community recap</NuxtLink>
	</main>
</template>
