<template>
	<ShowcaseHeader :hide-media="!level.publiclyVisible" :fact-columns="3">
		<UBadge
			v-if="level.adventure"
			class="mb-2"
			color="primary"
			variant="soft"
			to="/adventure"
			>{{ labels.adventure }}</UBadge
		>
		<ShowcaseTitle :title="level.name" />
		<p v-if="level.publiclyVisible" class="mt-2 text-sm text-muted-foreground">
			<NuxtLink
				v-if="level.authorId"
				:to="`/user/${level.authorId}`"
				class="hover:text-primary"
				>{{ level.authorName ?? labels.unknownAuthor }}</NuxtLink
			>
			<template v-else>{{ level.authorName ?? labels.unknownAuthor }}</template>
		</p>
		<template #media>
			<ShowcaseMedia
				:image-url="level.imageUrl"
				:image-alt="level.name"
				priority
				class="rounded-t-2xl lg:rounded-l-2xl lg:rounded-tr-none"
				:style="transition.targetStyle('level', transitionId, 'media')"
				data-shared-transition-target="media"
			/>
		</template>
		<template #facts>
			<ShowcaseFact
				v-for="metric in metrics"
				:key="metric.label"
				:label="metric.label"
				compact
				>{{ metric.value }}</ShowcaseFact
			>
			<ShowcaseFact
				v-if="level.publiclyVisible && level.dateCreated"
				:label="labels.published"
				compact
				><NuxtTime
					:datetime="level.dateCreated"
					:locale="locale"
					day="numeric"
					month="short"
					year="numeric"
			/></ShowcaseFact>
		</template>
		<template #actions>
			<div class="flex flex-wrap items-center gap-2">
				<UButton
					v-if="level.publiclyVisible && workshopUrl"
					:to="workshopUrl"
					size="lg"
					target="_blank"
					rel="noopener"
					icon="i-tabler-brand-steam"
					>{{ labels.workshopAction }}</UButton
				>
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
