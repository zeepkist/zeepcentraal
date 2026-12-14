<script setup lang="ts">
definePageMeta({ layout: 'unsoaped', key: (route) => route.path + String(route.query.year ?? '') })
</script>

<template>
	<UnsoapedPage />
</template>
