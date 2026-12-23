<script setup lang="ts">
const props = defineProps<{ items: { label: string; to?: string }[] }>()
const { t } = useAppI18n()
const route = useRoute()
const links = computed(() => {
	const entries = props.items.map((item) => ({
		label: item.label,
		to: item.to ?? route.fullPath.split('#')[0] ?? route.path,
	}))
	const roundPath = [route.path, ...entries.map((item) => item.to)]
		.map((path) => path.match(/^\/super-league\/season-\d+\/round-\d+/)?.[0])
		.find(Boolean)
	const voteResultsPath = roundPath && `${roundPath}/votes`
	const related = [
		{ label: t('zsl.voting.vote'), to: '/super-league/vote' },
		...(voteResultsPath ? [{ label: t('zsl.voting.resultsTitle'), to: voteResultsPath }] : []),
		{ label: t('zsl.submitLevel'), to: '/super-league/submit-level' },
	]
	const pathOf = (item: { to: string }) => item.to.split(/[?#]/)[0]
	const relatedPaths = new Set(related.map(pathOf))
	const ancestors = entries.filter((item) => !relatedPaths.has(pathOf(item)))
	const actions = related.map(
		(item) => entries.find((entry) => pathOf(entry) === item.to) ?? item,
	)
	return [...ancestors, ...actions].map((item) => ({
		...item,
		active: pathOf(item) === route.path,
	}))
})
</script>

<template>
	<ShowcasePage>
		<SectionPageHeader :title="t('nav.zsl')">
			<SectionNavigation class="flex-wrap" :label="t('zsl.breadcrumbs')" :links="links" />
		</SectionPageHeader>
		<slot />
	</ShowcasePage>
</template>
