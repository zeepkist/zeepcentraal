<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="t('nav.records')"
		:title="t('pages.records.title')"
		:description="t('pages.records.description')"
	/>
</template>

<script setup lang="ts">
const { t } = useAppI18n()
</script>
