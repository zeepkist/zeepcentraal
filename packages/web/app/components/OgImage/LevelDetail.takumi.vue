<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="t('nav.levels')"
		:title="getLevelDisplayName(item?.name, props.slug)"
		:description="item ? (item.author?.steamName ?? t('common.unknownAuthor')) : undefined"
		:image-url="item?.imageUrl ?? undefined"
	/>
</template>

<script setup lang="ts">
import { getLevelDisplayName } from '~/utils/levelDisplay'

const props = defineProps<{ slug: string }>()
const { t } = useAppI18n()
const item = await useOgLevelDetailData(props.slug)
</script>
