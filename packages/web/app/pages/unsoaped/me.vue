<script setup lang="ts">
definePageMeta({ layout: 'unsoaped' })
const session = useSessionStore()
const route = useRoute()
useUnsoapedPreview(
	() => 'Your Zeepkist Unsoaped',
	'How many times did you say “one more run” this year?',
)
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
