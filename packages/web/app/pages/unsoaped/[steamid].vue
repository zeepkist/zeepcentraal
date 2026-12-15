<script setup lang="ts">
definePageMeta({
	layout: 'unsoaped',
	middleware: 'unsoaped-launch',
	key: (route) => route.path + String(route.query.year ?? ''),
})
const route = useRoute()
</script>

<template>
	<UnsoapedPage :steam-id="String(route.params.steamid)" />
</template>
