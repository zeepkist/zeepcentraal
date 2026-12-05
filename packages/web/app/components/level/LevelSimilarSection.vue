<script setup lang="ts">
const props = defineProps<{ xxHash: string; viewerId?: number }>()
const { t } = useAppI18n()
const similar = useLevelSimilar(computed(() => props.xxHash), computed(() => props.viewerId))
const { levels, page, pagination, pending, error, result } = similar
if (import.meta.server) await result
</script>

<template>
	<section aria-labelledby="level-similar-heading" class="space-y-4">
		<SectionHeader id="level-similar-heading" :title="t('levels.detail.similar.title')" />
		<DataState :pending="pending && levels.length === 0 && !error" :error="error" :empty="levels.length === 0" :loading-label="t('common.loading')" :error-title="t('common.error')" :empty-title="t('levels.detail.similar.empty')">
			<template #pending>
				<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
					<USkeleton v-for="index in 6" :key="index" class="h-64 rounded-2xl" />
				</div>
			</template>
			<LevelGrid :levels="levels" :transition-scope="`similar-levels-${xxHash}`" />
		</DataState>
		<CursorPagination :page="page" :can-go-previous="pagination.canGoPrevious(page)" :can-go-next="pagination.canGoNext(page)" :pending="pending" :label="t('common.pagination')" :loading-label="t('common.loading')" :first-label="t('common.first')" :previous-label="t('common.previous')" :next-label="t('common.next')" :last-label="t('common.last')" @first="pagination.first()" @previous="pagination.previous(page)" @next="pagination.next(page)" @last="pagination.last()" />
	</section>
</template>
