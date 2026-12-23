<script setup lang="ts">
const { t } = useAppI18n()

const props = defineProps<{ levelId: number }>()
const memberships = useLevelWorkshops(computed(() => props.levelId))
const { result, workshops, page, pagination } = memberships
if (import.meta.server) await result
const pending = computed(() =>
	pagination.isInitialPending(result.fetching.value, workshops.value.length),
)
const error = computed(() => result.error.value?.message)
</script>

<template>
	<section
		v-if="pending || error || workshops.length"
		aria-labelledby="level-workshop-heading"
		class="space-y-4"
	>
		<SectionHeader id="level-workshop-heading" :title="t('workshop.levelSection.title')" />
		<DataState
			:pending="pending"
			:error="error"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('common.empty')"
		>
			<WorkshopGrid :workshops="workshops" :columns="1" />
		</DataState>
		<div class="@container/playlist-results">
			<WorkshopPagination
				container-responsive
				:page="page"
				:pagination="pagination"
				:pending="result.fetching.value"
			/>
		</div>
	</section>
</template>
