<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="t('pages.users.eyebrow')"
		:title="t('pages.users.title')"
		:description="t('pages.users.description')"
	/>
</template>

<script setup lang="ts">
const { t } = useAppI18n()
</script>
