<template>
	<UCard
		class="h-full overflow-hidden rounded-2xl"
		:class="
			compact
				? 'border-border/80 bg-linear-to-br from-card via-card to-primary/5 shadow-sm'
				: 'border border-border bg-card ring-0 shadow-none'
		"
		:ui="compact ? compactCardUi : undefined"
	>
		<template #header>
			<div class="flex items-start justify-between gap-3">
				<div>
					<h3 class="font-bold text-highlighted">{{ title }}</h3>
					<p
						class="mt-1 text-muted-foreground"
						:class="compact ? 'line-clamp-2 text-xs' : 'text-sm'"
					>
						{{ description }}
					</p>
				</div>
				<span
					class="rounded-lg bg-primary/10 text-primary"
					:class="compact ? 'p-1.5' : 'p-2'"
				>
					<TablerIcon :name="icon" class="size-5" />
				</span>
			</div>
		</template>

		<div
			v-if="unavailable"
			class="flex min-h-40 items-center justify-center text-sm font-semibold text-muted-foreground"
		>
			{{ unavailableLabel }}
		</div>
		<div v-else :class="compact ? 'space-y-3' : 'space-y-5'">
			<DashboardDonutChart
				v-if="pending || steeringTotal > 0"
				:pending="pending"
				:entries="steeringEntries"
				:total-label="steeringTotalLabel"
				:ariaLabel="title"
				:compact="compact"
				half
			/>
			<div
				v-else
				class="flex items-center justify-center text-sm text-muted-foreground"
				:class="compact ? 'min-h-40' : 'min-h-56'"
			>
				{{ emptyLabel }}
			</div>

			<USeparator />

			<div class="grid gap-2 sm:grid-cols-3">
				<div
					v-for="metric in actions"
					:key="metric.key"
					class="rounded-xl border border-border/50 bg-muted/30"
					:class="compact ? 'p-3' : 'p-4'"
				>
					<TablerIcon :name="metric.icon" class="size-4 text-primary" />
					<USkeleton
						v-if="pending"
						:class="compact ? 'mt-2 h-7 w-16' : 'mt-4 h-8 w-16'"
					/>
					<p
						v-else
						class="font-black tabular-nums text-highlighted"
						:class="compact ? 'mt-2 text-xl' : 'mt-4 text-2xl'"
					>
						{{ metric.value }}
					</p>
					<p class="mt-1 text-xs text-muted-foreground">{{ metric.label }}</p>
				</div>
			</div>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import type { DashboardChartEntry, DashboardStatisticsMetric } from '~/types/app'
import type { TablerIconName } from '~/utils/icons'

const props = withDefaults(
	defineProps<{
		title: string
		pending?: boolean
		description: string
		icon: TablerIconName
		steeringEntries: DashboardChartEntry[]
		steeringTotalLabel: string
		actions: DashboardStatisticsMetric[]
		emptyLabel: string
		unavailable?: boolean
		unavailableLabel?: string
		compact?: boolean
	}>(),
	{ compact: false, unavailable: false, unavailableLabel: '' },
)

const compactCardUi = { header: 'p-4 sm:p-4', body: 'p-4 sm:p-4' }
const steeringTotal = computed(() =>
	props.steeringEntries.reduce((total, entry) => total + entry.value, 0),
)
</script>
