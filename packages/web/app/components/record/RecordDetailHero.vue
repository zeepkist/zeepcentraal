<template>
	<ShowcaseHeader fact-columns="responsive">
		<template #media
			><ShowcaseMedia :image-url="imageUrl" :image-alt="levelName" priority
		/></template>
		<div class="mb-2 flex flex-wrap gap-2">
			<UBadge v-if="record.isWorldRecord" color="primary" variant="subtle">{{
				labels.worldRecord
			}}</UBadge>
			<UBadge
				v-else-if="record.isPersonalBest"
				class="bg-purple-500/15 text-purple-300 ring-purple-400/25"
				variant="soft"
				>{{ labels.personalBest }}</UBadge
			>
			<UBadge color="neutral" variant="soft">{{ labels.record(record.recordId) }}</UBadge>
		</div>
		<ShowcaseTitle
			:title="formatTime(record.time)"
			class="tabular-nums"
			:aria-label="`${labels.recordTime} ${formatTime(record.time)}`"
			:style="transition.targetStyle('record', record.recordId, 'metric')"
			data-shared-transition-target="metric"
		/>
		<div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
			<component
				:is="record.userSteamId ? NuxtLink : 'span'"
				:to="record.userSteamId ? `/user/${record.userSteamId}` : undefined"
				class="font-semibold"
				:class="{ 'text-primary hover:underline': record.userSteamId }"
				:style="transition.targetStyle('record', record.recordId, 'title')"
				data-shared-transition-target="title"
				>{{ record.userName ?? labels.unknownPlayer }}</component
			>
			<span>{{ labels.set }} <NuxtTime :datetime="record.dateCreated" relative /></span>
		</div>
		<template #facts>
			<ShowcaseFact v-for="metric in metrics" :key="metric.label" :label="metric.label">{{
				metric.value
			}}</ShowcaseFact>
		</template>
		<template #actions>
			<UButton :to="`/level/${levelHash}`" icon="i-tabler-road">{{ levelName }}</UButton>
		</template>
	</ShowcaseHeader>
</template>

<script setup lang="ts">
import { NuxtLink } from '#components'
import type { RecordHeroSource } from '~/types/recordDetail'
import { getNumberFormatter } from '~/utils/intlFormatters'

const props = defineProps<{
	record: RecordHeroSource
	levelHash: string
	levelName: string
	imageUrl?: string | null
	gameVersion?: string | null
	modVersion?: string | null
	ghostVersion?: number | null
	levelRank?: number | null
	rankedPoints?: number | null
	labels: {
		worldRecord: string
		personalBest: string
		record: (id: number) => string
		recordTime: string
		unknownPlayer: string
		set: string
		gameVersion: string
		modVersion: string
		ghostVersion: string
		levelRank: string
		rankedPoints: string
		unavailable: string
	}
}>()

const { locale } = useAppI18n()
const transition = useSharedViewTransition()
const numberFormat = computed(() => getNumberFormatter(locale.value, 'one-decimal'))
const metrics = computed(() => [
	{
		label: props.labels.levelRank,
		value: props.levelRank
			? `#${numberFormat.value.format(props.levelRank)}`
			: props.labels.unavailable,
	},
	{ label: props.labels.rankedPoints, value: formatNumber(props.rankedPoints) },
	{
		label: props.labels.ghostVersion,
		value: props.ghostVersion ? `V${props.ghostVersion}` : props.labels.unavailable,
	},
	{
		label: props.labels.gameVersion,
		value: props.gameVersion || props.labels.unavailable,
	},
	{ label: props.labels.modVersion, value: props.modVersion || props.labels.unavailable },
])

function formatNumber(value: number | null | undefined) {
	return value == null ? props.labels.unavailable : numberFormat.value.format(value)
}

function formatTime(seconds: number) {
	const minutes = Math.floor(seconds / 60)
	return `${minutes}:${(seconds - minutes * 60).toFixed(3).padStart(6, '0')}`
}
</script>
