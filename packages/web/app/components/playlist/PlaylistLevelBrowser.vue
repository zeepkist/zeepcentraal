<script setup lang="ts">
const { t } = useAppI18n()
const session = useSessionStore()
const explorer = useLevels(computed(() => session.user?.id))
const { levels, page, pagination, result } = explorer
</script>

<template>
	<section :aria-label="t('playlist.tabs.browser')" class="@container/playlist-browser min-w-0">
		<div
			class="grid min-w-0 gap-5 @min-[40rem]/playlist-browser:grid-cols-[17rem_minmax(0,1fr)]"
		>
			<LevelFilterPanel :explorer="explorer" class="min-w-0 self-start" />
			<div class="@container/playlist-results min-w-0 space-y-5">
				<DataState
					:pending="pagination.isInitialPending(result.fetching.value, levels.length)"
					:error="result.error.value?.message"
					:empty="levels.length === 0"
					:loading-label="t('common.loading')"
					:error-title="t('common.error')"
					:empty-title="t('common.empty')"
				>
					<template #pending><LevelGridSkeleton container-responsive /></template>
					<LevelGrid
						:levels="levels"
						container-responsive
						transition-scope="playlist-browser"
					/>
				</DataState>
				<ExplorerPagination
					container-responsive
					:page="page"
					:pagination="pagination"
					:pending="result.fetching.value"
				/>
			</div>
		</div>
	</section>
</template>
