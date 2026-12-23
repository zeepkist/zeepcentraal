<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="t('pages.adventure.eyebrow')"
		:title="title"
		:description="t('pages.adventure.description')"
		:image-url="cover"
	/>
</template>

<script setup lang="ts">
import { findAdventureSeries } from '~/utils/adventureSeries'

const props = defineProps<{ slug: string }>()
const { t } = useAppI18n()
const series = findAdventureSeries(props.slug)
const title = series ? t('adventure.series', { series: series.key }) : t('pages.adventure.title')
const cover = series
	? `assets/thumbnails/1/levels/${series.key}/${series.prefix}01.avif`
	: undefined
</script>
