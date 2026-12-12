<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="t('users.profile.eyebrow')"
		:title="name"
		:description="t('users.profile.seoDescription', { name })"
	/>
</template>

<script setup lang="ts">
const props = defineProps<{ slug: string }>()
const { t } = useAppI18n()
const user = await useOgUserDetailData(props.slug)
const name = user?.steamName ?? props.slug
</script>
