<script setup lang="ts">
definePageMeta({ layout: 'unsoaped', middleware: 'unsoaped-launch' })
const session = useSessionStore()
const route = useRoute()
useSeoMeta({ title: 'Your Zeepkist Unsoaped', robots: 'noindex' })
watchEffect(() => {
	if (import.meta.client && session.user?.steamId)
		void navigateTo(
			{ path: `/unsoaped/${session.user.steamId}`, query: route.query, hash: route.hash },
			{ replace: true },
		)
})
</script>

<template>
	<UnsoapedLogin v-if="!session.user?.steamId" />
</template>
