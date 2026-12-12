<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="t('pages.mods.eyebrow')"
		:title="t('pages.mods.title')"
		:description="t('pages.mods.description')"
	/>
</template>

<script setup lang="ts">
const { t } = useAppI18n()
</script>
