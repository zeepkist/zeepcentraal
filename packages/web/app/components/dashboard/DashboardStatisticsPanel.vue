<template>
	<div class="space-y-4" :inert="pending || undefined">
		<div class="grid gap-4 md:grid-cols-3">
			<div
				v-for="metric in model.distanceMetrics"
				:key="metric.key"
				class="rounded-2xl border border-border bg-card p-5"
			>
				<div class="flex items-start justify-between gap-3">
					<div>
						<p class="text-sm font-medium text-muted-foreground">{{ metric.label }}</p>
						<USkeleton v-if="pending" class="mt-2 h-9 w-28" />
						<p
							v-else
							class="mt-2 text-3xl font-black tabular-nums tracking-tight text-highlighted"
						>
							{{ metric.value }}
						</p>
					</div>
					<span class="rounded-xl bg-primary/10 p-2.5 text-primary">
						<TablerIcon :name="metric.icon" class="size-5" />
					</span>
				</div>
			</div>
		</div>

		<div
			class="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
		>
			<div>
				<div class="flex flex-wrap items-center gap-2">
					<p class="font-semibold text-highlighted">{{ model.periodSelectorLabel }}</p>
					<UBadge color="primary" variant="soft">{{ model.minimumVersionLabel }}</UBadge>
				</div>
				<p class="mt-1 text-sm text-muted-foreground">{{ model.periodDescription }}</p>
			</div>
			<div
				class="flex rounded-xl border border-border bg-card p-1"
				:aria-label="model.periodSelectorLabel"
			>
				<UButton
					:label="model.todayLabel"
					:variant="period === 'today' ? 'solid' : 'ghost'"
					color="primary"
					size="sm"
					@click="period = 'today'"
				/>
				<UButton
					:label="model.monthLabel"
					:variant="period === 'month' ? 'solid' : 'ghost'"
					color="primary"
					size="sm"
					@click="period = 'month'"
				/>
			</div>
		</div>

		<div class="grid gap-4 xl:grid-cols-2">
			<UCard
				v-for="chart in model.charts"
				:key="chart.key"
				class="h-full overflow-hidden rounded-2xl border border-border bg-card ring-0 shadow-none"
			>
				<template #header>
					<div class="flex items-start justify-between gap-4">
						<div>
							<h3 class="font-bold text-highlighted">{{ chart.title }}</h3>
							<p class="mt-1 text-sm text-muted-foreground">
								{{ chart.description }}
							</p>
						</div>
						<span class="rounded-lg bg-primary/10 p-2 text-primary">
							<TablerIcon :name="chart.icon" class="size-5" />
						</span>
					</div>
				</template>

				<DashboardDonutChart
					v-if="pending || chart.data[period].some((entry) => entry.value > 0)"
					:pending="pending"
					:distribution-key="chart.key"
					:entries="chart.data[period]"
					:total-label="chart.total[period]"
					:ariaLabel="chart.title"
				/>
				<div
					v-else
					class="flex min-h-72 items-center justify-center text-sm text-muted-foreground"
				>
					{{ model.emptyLabel }}
				</div>
			</UCard>

			<DashboardDriverInputsCard
				:pending="pending"
				:title="model.driverInputs.title"
				:description="model.driverInputs.description"
				:icon="model.driverInputs.icon"
				:steering-entries="model.driverInputs.steering[period]"
				:steering-total-label="model.driverInputs.steeringTotal[period]"
				:actions="model.driverInputs.actions[period]"
				:empty-label="model.emptyLabel"
			/>
		</div>

		<div class="grid gap-4 lg:grid-cols-2">
			<UCard
				class="overflow-hidden rounded-2xl border border-border bg-card ring-0 shadow-none"
			>
				<div class="flex h-full flex-col justify-between gap-6">
					<div class="flex items-start justify-between gap-4">
						<div>
							<p class="text-sm font-semibold text-primary">
								{{ model.averageSpeed.title }}
							</p>
							<p class="mt-1 text-sm text-muted-foreground">
								{{ model.averageSpeed.description }}
							</p>
						</div>
						<TablerIcon name="gauge" class="size-7 text-primary" />
					</div>
					<USkeleton v-if="pending" class="h-12 w-36" />
					<p
						v-else
						class="text-3xl sm:text-5xl font-black tabular-nums tracking-tight text-highlighted"
					>
						{{ model.averageSpeed.data[period] }}
					</p>
				</div>
			</UCard>

			<UCard
				class="overflow-hidden rounded-2xl border border-border bg-card ring-0 shadow-none"
			>
				<div class="flex h-full flex-col justify-between gap-6">
					<div class="flex items-start justify-between gap-4">
						<div>
							<p class="text-sm font-semibold text-primary">
								{{ model.averageGforce.title }}
							</p>
							<p class="mt-1 text-sm text-muted-foreground">
								{{ model.averageGforce.description }}
							</p>
						</div>
						<TablerIcon name="arrow-narrow-down-dashed" class="size-7 text-primary" />
					</div>
					<USkeleton v-if="pending" class="h-12 w-36" />
					<p
						v-else
						class="text-3xl sm:text-5xl font-black tabular-nums tracking-tight text-highlighted"
					>
						{{ model.averageGforce.data[period] }}
					</p>
				</div>
			</UCard>
		</div>
	</div>
</template>

<script setup lang="ts">
import type { DashboardStatisticsModel } from '~/types/app'

defineProps<{ model: DashboardStatisticsModel; pending?: boolean }>()

const period = ref<'today' | 'month'>('today')
</script>
