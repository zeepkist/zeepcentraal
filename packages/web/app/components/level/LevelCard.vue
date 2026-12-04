<template>
	<article
		class="relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors motion-hover motion-feedback hover:border-primary/50"
	>
		<div
			class="relative aspect-[2.15] overflow-hidden bg-muted"
			:style="transition.sourceStyle(transitionScope, 'level', level.xxHash, 'media')"
			data-shared-transition-source="media"
		>
			<NuxtImg
				v-if="level.imageUrl"
				:src="level.imageUrl"
				alt=""
				format="avif"
				width="1600"
				height="900"
				sizes="100vw sm:50vw xl:25vw"
				class="size-full object-cover"
				loading="lazy"
			/>
			<TablerIcon v-else name="photo-off" class="absolute inset-0 m-auto size-8 text-muted-foreground" aria-hidden="true" />
			<span v-if="publishLabel" class="pointer-events-none absolute right-2 bottom-2 z-10 rounded-md bg-black/75 px-2 py-1 text-xs font-bold text-white">
				<span class="sr-only">{{ t('levels.card.created') }} </span><time :datetime="publishDate">{{ publishLabel }}</time>
			</span>
		</div>
		<div class="flex flex-1 flex-col gap-3 p-3">
			<div class="min-w-0">
				<h3 class="truncate font-bold" :title="level.name">
					<NuxtLink
						:to="`/level/${level.xxHash}`"
						class="after:absolute after:inset-0 after:rounded-xl hover:text-primary focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
						@click.capture="beginTransition"
					>{{ level.name }}</NuxtLink>
				</h3>
				<p v-if="level.authorName" class="truncate text-sm text-muted-foreground" :title="level.authorName">
					<NuxtLink v-if="level.authorSteamId" :to="`/user/${level.authorSteamId}`" class="relative z-10 hover:text-primary hover:underline">{{ level.authorName }}</NuxtLink>
					<template v-else>{{ level.authorName }}</template>
				</p>
			</div>
			<LevelCardStats :metrics="cardMetrics" />
			<component
				v-if="bestTime != null"
				:is="recordTo ? NuxtLink : 'div'"
				:to="recordTo"
				class="mt-auto flex items-center gap-2 rounded-xl border p-2"
				:class="recordTo ? 'relative z-10 border-primary/25 bg-primary/10 hover:border-primary' : 'border-border bg-muted'"
				:style="isWorldRecord ? transition.sourceStyle(transitionScope, 'level', level.xxHash, 'worldRecord') : undefined"
				:data-shared-transition-source="isWorldRecord ? 'worldRecord' : undefined"
			>
				<MedalBadge v-if="isWorldRecord && worldRecordMedal" :tier="worldRecordMedal.tier" compact />
				<span class="min-w-0 flex-1">
					<span class="block text-xs font-semibold" :class="{ 'text-primary': isWorldRecord }">{{ t(isWorldRecord ? 'levels.card.worldRecord' : 'levels.card.authorTime') }}</span>
					<span v-if="bestTimeAuthor" :title="bestTimeAuthor" class="block truncate text-xs text-muted-foreground">{{ bestTimeAuthor }}</span>
				</span>
				<strong class="shrink-0 text-sm tabular-nums">{{ formatTime(bestTime) }}</strong>
			</component>
		</div>
		<div class="relative z-10 mx-3 mb-3 flex items-center gap-2">
			<slot name="actions">
				<PlaylistAddButton :level="level" block class="min-w-0 flex-1" />
				<FavouriteLevelButton :level="level" showcase />
			</slot>
		</div>
	</article>
</template>

<script setup lang="ts">
import { NuxtLink } from '#components'
import type { LevelSummary } from '~/types/app'
import { getNumberFormatter } from '~/utils/intlFormatters'
import { createLevelRatingFormatter, isLevelRatingAvailable } from '~/utils/levelRating'
import { MEDALS } from '~/utils/medals'

const props = defineProps<{
	level: LevelSummary
	transitionScope: string
}>()

const { locale, t } = useAppI18n()
const transition = useSharedViewTransition()
const numberFormat = computed(() => getNumberFormatter(locale.value))
const ratingFormat = computed(() => createLevelRatingFormatter(locale.value))
const bestTime = computed(() => props.level.worldRecordTime ?? props.level.medals?.author)
const isWorldRecord = computed(() => props.level.worldRecordTime != null)
const bestTimeAuthor = computed(() => isWorldRecord.value ? props.level.worldRecordAuthorName : props.level.authorName)
const worldRecordMedal = computed(() => MEDALS.find(medal => medal.tier === props.level.worldRecordMedal))
const recordTo = computed(() =>
	isWorldRecord.value && props.level.worldRecordId != null ? `/record/${props.level.worldRecordId}` : undefined,
)
const publishDate = computed(() => props.level.publishedAt ?? props.level.dateCreated)
const publishLabel = computed(() => {
	const date = Date.parse(publishDate.value)
	return Number.isFinite(date) ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeZone: 'UTC' }).format(date) : ''
})
const cardMetrics = computed(() => [
	{ label: t('common.points'), value: formatMetric(props.level.points) },
	{ label: t('levels.card.personalBests'), value: formatMetric(props.level.personalBestCount) },
	{ label: t('common.records'), value: formatMetric(props.level.recordCount) },
	{ label: t('levels.card.rating'), value: isLevelRatingAvailable(props.level.rating, props.level.voteCount) ? ratingFormat.value.format(props.level.rating) : t('levels.card.unavailable') },
])

function formatMetric(value?: number | null) {
	return value == null ? t('levels.card.unavailable') : numberFormat.value.format(value)
}

function beginTransition(event: MouseEvent) {
	transition.begin({
		event,
		entity: 'level',
		entityId: props.level.xxHash,
		scope: props.transitionScope,
		targetRoute: `/level/${props.level.xxHash}`,
		preview: {
			title: props.level.name,
			subtitle: props.level.authorName,
			mediaUrl: props.level.imageUrl,
			mediaAlt: props.level.name,
			worldRecord: props.level.worldRecordTime == null ? undefined : {
				time: props.level.worldRecordTime,
				medal: props.level.worldRecordMedal,
				recordId: props.level.worldRecordId ?? undefined,
				userName: props.level.worldRecordAuthorName,
				userSteamId: props.level.worldRecordAuthorSteamId,
			},
		},
	})
}

function formatTime(seconds: number) {
	const minutes = Math.floor(seconds / 60)
	return `${minutes}:${(seconds - minutes * 60).toFixed(3).padStart(6, '0')}`
}
</script>
