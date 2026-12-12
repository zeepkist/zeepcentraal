<template>
	<OgFrame
		style="font-family: DINish, sans-serif"
		:eyebrow="t('pages.mods.eyebrow')"
		:title="mod?.name ?? t('mods.detail.notFound')"
		:description="mod?.authorName ?? t('pages.mods.seo.description')"
		:image-url="mod?.imageUrl ?? undefined"
	/>
</template>

<script setup lang="ts">
import { normalizeModSlug } from '~/utils/modExplorer'

const props = defineProps<{ slug: string }>()
const { t } = useAppI18n()
const modSlug = normalizeModSlug(props.slug)
const { data: mod } = await useFetch<{ name: string; authorName: string; imageUrl: string | null }>(
	`/api/modio/og/${modSlug || '__invalid__'}`,
	{ $fetch: import.meta.server ? globalThis.$fetch : undefined },
)
</script>
