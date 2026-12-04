<script setup lang="ts">
const { t } = useAppI18n()

usePageSeo('playlist')
</script>

<template>
	<ShowcasePage class="max-w-none">
		<PageHeader title-only :title="t('pages.playlist.title')" />
		<PlaylistWorkspace />
	</ShowcasePage>
</template>
