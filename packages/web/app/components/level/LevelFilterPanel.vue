<template>
	<SidebarPanel
		icon="adjustments"
		:title="t('levels.filters.title')"
		:count="t('levels.results', { count: result.data.value?.levels?.totalCount ?? 0 })"
	>
		<div class="grid gap-4">
			<UFormField :label="t('levels.filters.search')">
				<UInput
					:model-value="search"
					class="w-full"
					@update:model-value="search = String($event)"
				>
					<template #leading
						><TablerIcon name="search" class="size-4 text-muted-foreground"
					/></template>
				</UInput>
			</UFormField>
			<UFormField :label="t('levels.filters.author')">
				<UInputMenu
					:model-value="author"
					:items="authorSuggestions"
					:loading="authorSuggestionsPending"
					:placeholder="t('levels.filters.author')"
					class="w-full"
					mode="autocomplete"
					value-key="value"
					ignore-filter
					clear
					@update:model-value="author = String($event ?? '')"
				/>
			</UFormField>
			<UFormField :label="t('levels.filters.adventure')">
				<USelect
					:model-value="adventure"
					:items="adventureOptions"
					class="w-full"
					@update:model-value="adventure = String($event) as LevelTypeFilter"
				/>
			</UFormField>
			<UFormField>
				<template #label>
					<div class="flex w-full items-center justify-between gap-3">
						<span>{{ t('levels.filters.points') }}</span>
						<span class="text-xs tabular-nums text-muted-foreground">{{
							formatRange(points)
						}}</span>
					</div>
				</template>
				<USlider
					:model-value="points"
					:min="LEVEL_POINTS_MIN"
					:max="LEVEL_POINTS_MAX"
					:step="1"
					:min-steps-between-thumbs="1"
					tooltip
					@update:model-value="points = $event as [number, number]"
				/>
			</UFormField>
			<UFormField>
				<template #label>
					<div class="flex w-full items-center justify-between gap-3">
						<span>{{ t('levels.filters.rating') }}</span>
						<span class="text-xs tabular-nums text-muted-foreground">{{
							formatRatingRange(rating)
						}}</span>
					</div>
				</template>
				<USlider
					:model-value="rating"
					:min="LEVEL_RATING_MIN"
					:max="LEVEL_RATING_MAX"
					:step="1"
					:min-steps-between-thumbs="1"
					tooltip
					@update:model-value="rating = $event as [number, number]"
				/>
			</UFormField>
			<UFormField :label="t('levels.filters.personalBest')">
				<USelect
					:model-value="personalBest"
					:items="viewerFilterOptions"
					:disabled="!session.user"
					class="w-full"
					@update:model-value="personalBest = String($event) as ViewerLevelFilter"
				/>
			</UFormField>
			<UFormField :label="t('levels.filters.worldRecord')">
				<USelect
					:model-value="worldRecord"
					:items="viewerFilterOptions"
					:disabled="!session.user"
					class="w-full"
					@update:model-value="worldRecord = String($event) as ViewerLevelFilter"
				/>
			</UFormField>
			<p v-if="!session.user" class="-mt-2 text-xs text-muted-foreground">
				{{ t('levels.filters.viewerFilterHint') }}
			</p>
			<UFormField :label="t('levels.filters.sort')">
				<USelect
					:model-value="sort"
					:items="sortOptions"
					class="w-full"
					@update:model-value="sort = String($event) as LevelSort"
				/>
			</UFormField>
			<UButton color="primary" block @click="applyFilters">{{
				t('levels.filters.apply')
			}}</UButton>
		</div>
	</SidebarPanel>
</template>

<script setup lang="ts">
import { LEVEL_SORTS, type LevelSort } from '~/composables/useLevels'
import type { SortOption } from '~/types/app'
import {
	LEVEL_POINTS_MAX,
	LEVEL_POINTS_MIN,
	LEVEL_RATING_MAX,
	LEVEL_RATING_MIN,
	type LevelTypeFilter,
	type ViewerLevelFilter,
} from '~/utils/levelExplorer'
const props = defineProps<{ explorer: ReturnType<typeof useLevels> }>()
const { t, locale } = useAppI18n()
const session = useSessionStore()
const {
	adventure,
	applyFilters,
	author,
	authorSuggestions,
	authorSuggestionsPending,
	personalBest,
	points,
	rating,
	result,
	search,
	sort,
	worldRecord,
} = props.explorer
const adventureOptions = computed<SortOption<LevelTypeFilter>[]>(() => [
	{ label: t('levels.filters.all'), value: 'all' },
	{ label: t('levels.filters.adventureOnly'), value: 'yes' },
	{ label: t('levels.filters.communityOnly'), value: 'no' },
])
const sortOptions = computed<SortOption<LevelSort>[]>(() => [
	{ label: t('levels.sort.latest'), value: LEVEL_SORTS.latest },
	{ label: t('levels.sort.points'), value: LEVEL_SORTS.points },
	{ label: t('levels.sort.rating'), value: LEVEL_SORTS.rating },
	{ label: t('levels.sort.popularYear'), value: LEVEL_SORTS.hotYear },
	{ label: t('levels.sort.popularMonth'), value: LEVEL_SORTS.hotMonth },
	{ label: t('levels.sort.popularToday'), value: LEVEL_SORTS.hotToday },
	{ label: t('levels.sort.records'), value: LEVEL_SORTS.records },
	{ label: t('levels.sort.votes'), value: LEVEL_SORTS.votes },
	{ label: t('levels.sort.favourites'), value: LEVEL_SORTS.favourites },
])
const viewerFilterOptions = computed<SortOption<ViewerLevelFilter>[]>(() => [
	{ label: t('levels.filters.viewerAll'), value: 'all' },
	{ label: t('levels.filters.viewerYes'), value: 'yes' },
	{ label: t('levels.filters.viewerNo'), value: 'no' },
])
const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
const formatRange = (range: [number, number]) =>
	`${numberFormat.value.format(range[0])}–${numberFormat.value.format(range[1])}`
const formatRatingRange = (range: [number, number]) =>
	`${numberFormat.value.format(range[0])}%–${numberFormat.value.format(range[1])}%`
</script>
