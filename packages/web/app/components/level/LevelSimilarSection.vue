<script setup lang="ts">
const props = defineProps<{ xxHash: string; viewerId?: number }>()
const { t } = useAppI18n()
const similar = useLevelSimilar(
	computed(() => props.xxHash),
	computed(() => props.viewerId),
)
const { levels, page, pagination, pending, error, result } = similar
if (import.meta.server) await result
</script>

<template>
	<section aria-labelledby="level-similar-heading" class="space-y-4">
		<SectionHeader id="level-similar-heading" :title="t('levels.detail.similar.title')" />
		<DataState
			:pending="pending && levels.length === 0 && !error"
			:error="error"
			:empty="levels.length === 0"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('levels.detail.similar.empty')"
		>
			<template #pending><LevelGridSkeleton /></template>
			<LevelGrid :levels="levels" :transition-scope="`similar-levels-${xxHash}`" />
		</DataState>
		<ExplorerPagination :page="page" :pagination="pagination" :pending="pending" />
	</section>
</template>
