<template>
	<ShowcaseHeader :hide-media="!level.publiclyVisible" :fact-columns="3">
		<UBadge v-if="level.adventure" class="mb-2" color="primary" variant="soft" to="/adventure">{{ labels.adventure }}</UBadge>
		<ShowcaseTitle :title="level.name" />
		<p v-if="level.publiclyVisible" class="mt-2 text-sm text-muted-foreground">
			<NuxtLink v-if="level.authorId" :to="`/user/${level.authorId}`" class="hover:text-primary">{{ level.authorName ?? labels.unknownAuthor }}</NuxtLink>
			<template v-else>{{ level.authorName ?? labels.unknownAuthor }}</template>
		</p>
		<template #media>
			<div class="absolute inset-0 overflow-hidden rounded-t-2xl lg:rounded-l-2xl lg:rounded-tr-none" :style="transition.targetStyle('level', transitionId, 'media')" data-shared-transition-target="media">
				<NuxtImg v-if="level.imageUrl" :src="level.imageUrl" :alt="level.name" width="1600" height="900" format="avif" sizes="100vw lg:60vw" class="size-full object-cover" preload fetchpriority="high" />
				<div v-else class="grid size-full place-items-center bg-muted"><TablerIcon name="photo-off" class="size-12 text-muted-foreground" /></div>
			</div>
		</template>
		<template #facts>
			<div v-for="metric in metrics" :key="metric.label" class="min-w-0">
				<dt class="text-xs font-semibold text-muted-foreground">{{ metric.label }}</dt>
				<dd class="mt-1 text-sm font-black tabular-nums">{{ metric.value }}</dd>
			</div>
			<div v-if="level.publiclyVisible && level.dateCreated" class="min-w-0">
				<dt class="text-xs font-semibold text-muted-foreground">{{ labels.published }}</dt>
				<dd class="mt-1 text-sm font-black"><NuxtTime :datetime="level.dateCreated" :locale="locale" day="numeric" month="short" year="numeric" /></dd>
			</div>
		</template>
		<template #actions>
			<div class="flex flex-wrap items-center gap-2">
				<UButton v-if="level.publiclyVisible && workshopUrl" :to="workshopUrl" size="lg" target="_blank" rel="noopener" icon="i-tabler-brand-steam">{{ labels.workshopAction }}</UButton>
				<PlaylistAddButton :level="level" size="lg" />
				<FavouriteLevelButton :level="level" size="lg" showcase />
			</div>
		</template>
	</ShowcaseHeader>
</template>

<script setup lang="ts">
import type { LevelSummary } from '~/types/app'
import { getNumberFormatter } from '~/utils/intlFormatters'
import { isLevelRatingAvailable } from '~/utils/levelRating'

const props = defineProps<{
	level: LevelSummary
	transitionId: string
	workshopUrl?: string
	labels: {
		adventure: string
		published: string
		unknownAuthor: string
		points: string
		rating: string
		records: string
		personalBests: string
		trackLength: string
		unavailable: string
		worldRecord: string
		worldRecordSet: string
		noWorldRecordTitle: string
		noWorldRecordDescription: string
		workshopAction: string
	}
}>()

const { locale, t } = useAppI18n()
const transition = useSharedViewTransition()
const numberFormat = computed(() => getNumberFormatter(locale.value))
const percentFormat = computed(() => getNumberFormatter(locale.value, 'percent-one-decimal'))
const distanceFormat = computed(() => getNumberFormatter(locale.value, 'one-decimal'))
const metrics = computed(() => [
	{ label: props.labels.points, value: formatNumber(props.level.points) },
	{
		label: props.labels.rating,
		value: formatRating(props.level.rating, props.level.voteCount),
	},
	{ label: props.labels.records, value: formatNumber(props.level.recordCount) },
	{ label: props.labels.personalBests, value: formatNumber(props.level.personalBestCount) },
	{ label: props.labels.trackLength, value: formatDistance(props.level.trackLength) },
])

function formatNumber(value: number | null | undefined) {
	return value == null ? props.labels.unavailable : numberFormat.value.format(value)
}

function formatRating(value: number | null | undefined, voteCount: number | undefined) {
	return isLevelRatingAvailable(value, voteCount)
		? percentFormat.value.format(value)
		: props.labels.unavailable
}

function formatDistance(value: number | null | undefined) {
	if (value == null) return props.labels.unavailable
	if (value >= 1000) return `${distanceFormat.value.format(value / 1000)} km`
	return `${distanceFormat.value.format(value)} m`
}

</script>
