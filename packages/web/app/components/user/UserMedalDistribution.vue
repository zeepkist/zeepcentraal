<script setup lang="ts">
import type { DashboardChartEntry } from '~/types/app'
import { type MedalCounts, MEDALS } from '~/utils/medals'

const props = defineProps<{ counts: MedalCounts }>()
const { t, locale } = useAppI18n()
const number = computed(() => new Intl.NumberFormat(locale.value))
const entries = computed<DashboardChartEntry[]>(() => [
	...MEDALS.map((medal) => ({
		key: medal.key,
		label: t(medal.labelKey),
		value: props.counts[medal.key],
		formattedValue: number.value.format(props.counts[medal.key]),
		color: medal.color,
		image: medal.src,
	})),
	{
		key: 'none',
		label: t('medals.none'),
		value: props.counts.none,
		formattedValue: number.value.format(props.counts.none),
		color: '#64748b',
	},
])
const total = computed(() => entries.value.reduce((sum, entry) => sum + entry.value, 0))
</script>

<template>
	<section aria-labelledby="profile-medals">
		<SectionHeader id="profile-medals" :title="t('medals.distribution')" />
		<div class="rounded-xl border border-border bg-card p-4">
			<DashboardDonutChart
				v-if="total > 0"
				compact
				stacked-legend
				full-width-legend-key="none"
				:entries="entries"
				:total-label="number.format(total)"
				:ariaLabel="t('medals.distribution')"
			/>
			<p v-else class="text-sm text-muted-foreground">{{ t('medals.empty') }}</p>
		</div>
	</section>
</template>
