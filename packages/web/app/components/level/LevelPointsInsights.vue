<template>
	<div class="rounded-2xl border border-border bg-gradient-to-br from-card to-primary/5 p-3 sm:p-4">
		<ClientOnly>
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
			<template #fallback>
				<figure class="grid h-[220px] grid-rows-[auto_minmax(0,1fr)_auto] gap-2">
					<figcaption class="flex justify-between gap-2 text-sm font-semibold">
						<span>{{ seriesLabel }}</span>
						<span class="tabular-nums">{{ numberFormat.format(history.at(-1)?.points ?? 0) }}</span>
					</figcaption>
					<svg viewBox="0 0 1000 200" preserveAspectRatio="none" class="size-full" aria-hidden="true">
						<path d="M 0 1 H 1000 M 0 100 H 1000 M 0 199 H 1000" class="stroke-border" vector-effect="non-scaling-stroke" />
						<polyline :points="previewLine" fill="none" stroke="#facc15" stroke-width="2" vector-effect="non-scaling-stroke" />
					</svg>
					<div class="flex justify-between gap-2 text-xs text-muted-foreground">
						<span>{{ formatDateAtIndex(0) }}</span>
						<span>{{ formatDateAtIndex(history.length - 1) }}</span>
					</div>
				</figure>
			</template>
		</ClientOnly>
	</div>
</template>

<script setup lang="ts">
import type { DashboardChartEntry } from '~/types/app'
import { LEVEL_POINTS_MAX, LEVEL_POINTS_MIN } from '~/utils/levelExplorer'
import type { LevelPointHistoryPoint } from '~/utils/levelPointsHistory'

const props = defineProps<{
	history: LevelPointHistoryPoint[]
	seriesLabel: string
}>()

const { locale } = useAppI18n()
const dateFormat = computed(
	() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeZone: 'Europe/London' }),
)
const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
const categories = computed(() => ({
	points: { name: props.seriesLabel, color: '#facc15' },
}))
const chartDuration = useMotionDuration(500)
const previewLine = computed(() => props.history.map(({ points }, index) => {
	const x = index * 1000 / Math.max(1, props.history.length - 1)
	const fraction = (points - LEVEL_POINTS_MIN) / (LEVEL_POINTS_MAX - LEVEL_POINTS_MIN)
	const y = 199 - Math.max(0, Math.min(1, fraction)) * 198
	return x + ',' + y
}).join(' '))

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
