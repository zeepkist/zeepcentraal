<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="t('pages.levels.eyebrow')"
		:title="t('pages.levels.title')"
		:description="t('pages.levels.description')"
	/>
</template>

<script setup lang="ts">
const { t } = useAppI18n()
</script>
