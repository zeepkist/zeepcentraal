<template>
	<div class="rounded-2xl border border-border bg-gradient-to-br from-card to-primary/5 p-3 sm:p-4">
		<div class="relative h-[220px]">
			<ChartLoadingSpinner v-if="pending" :label="t('common.loading')" />
			<ClientOnly v-else>
				<LineChart
					:data="history"
					:categories="categories"
					:y-axis="['points']"
					:y-domain="[LEVEL_POINTS_MIN, LEVEL_POINTS_MAX]"
					:height="220"
					:x-formatter="formatDateAtIndex"
					:line-width="3"
					:hide-legend="true"
					:duration="chartDuration"
				>
					<template #tooltip="{ values }">
						<DashboardChartTooltip
							:entries="resolveTooltipEntries(values)"
							:title="resolveTooltipTitle(values)"
							:show-percentage="false"
						/>
					</template>
				</LineChart>
				<template #fallback><ChartLoadingSpinner :label="t('common.loading')" /></template>
			</ClientOnly>
		</div>
	</div>
</template>

<script setup lang="ts">
import type { DashboardChartEntry } from '~/types/app'
import { LEVEL_POINTS_MAX, LEVEL_POINTS_MIN } from '~/utils/levelExplorer'
import type { LevelPointHistoryPoint } from '~/utils/levelPointsHistory'

const props = defineProps<{
	history: LevelPointHistoryPoint[]
	pending?: boolean
	seriesLabel: string
}>()

const { locale, t } = useAppI18n()
const dateFormat = computed(
	() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeZone: 'Europe/London' }),
)
const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
const categories = computed(() => ({
	points: { name: props.seriesLabel, color: '#facc15' },
}))
const chartDuration = useMotionDuration(500)

function formatDateAtIndex(index: number) {
	const value = props.history[index]?.date
	return value ? dateFormat.value.format(new Date(value)) : ''
}

function resolveTooltipTitle(values: unknown) {
	if (!values || typeof values !== 'object') return ''
	const date = (values as Record<string, unknown>).date
	return typeof date === 'string' ? dateFormat.value.format(new Date(date)) : ''
}

function resolveTooltipEntries(values: unknown): DashboardChartEntry[] {
	if (!values || typeof values !== 'object') return []
	const value = (values as Record<string, unknown>).points
	if (typeof value !== 'number') return []
	return [
		{
			key: 'points',
			label: props.seriesLabel,
			value,
			color: '#facc15',
			formattedValue: numberFormat.value.format(value),
		},
	]
}
</script>
