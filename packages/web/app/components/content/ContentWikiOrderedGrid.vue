<template>
	<ContentResourceGrid v-if="result?.pages.length">
		<ContentResourceCard
			v-for="page in result.pages"
			:key="page.path"
			:to="page.path"
			:icon="page.icon"
			:title="page.title"
			:description="page.description"
		/>
	</ContentResourceGrid>
</template>

<script setup lang="ts">
const route = useRoute()
const folder = computed(() => route.path.replace(/^\/|\/$/g, ''))
const { data: result, error } = await useOrderedWikiPages(folder)
if (error.value) throw error.value
</script>
