<template>
	<ul class="grid gap-2" :class="{ 'grid-cols-2': columns === 2 }" :aria-label="ariaLabel">
		<li
			v-for="entry in entries"
			:key="entry.key"
			class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center rounded-lg border border-border/60 bg-muted/25"
			:class="[
				columns === 2
					? 'gap-x-1 px-1.5 py-1 text-xs'
					: ['gap-x-2 px-3 text-sm', compact ? 'py-1' : 'py-2.5'],
				{ 'col-span-full': columns === 2 && entry.key === fullWidthKey },
			]"
		>
			<span class="inline-flex items-center" :class="columns === 2 ? 'gap-1' : 'gap-2'">
				<span
					aria-hidden="true"
					class="shrink-0 rounded-full"
					:class="columns === 2 ? 'size-2' : 'size-2.5'"
					:style="{ backgroundColor: entry.color }"
				/>
				<img
					v-if="entry.image"
					:src="entry.image"
					alt=""
					width="32"
					height="32"
					class="object-contain"
					:class="columns === 2 ? 'size-5' : 'size-8'"
				/>
			</span>
			<span
				class="min-w-0 truncate text-muted-foreground"
				:title="columns === 2 ? entry.label : undefined"
				>{{ entry.label }}</span
			>
			<span v-if="pending" class="text-right" aria-hidden="true">
				<USkeleton class="my-0.5 ml-auto h-4 w-10" />
				<USkeleton class="my-0.5 ml-auto h-3 w-7" />
			</span>
			<span v-else class="text-right">
				<span class="block font-semibold tabular-nums text-highlighted">{{
					entry.formattedValue
				}}</span>
				<span class="block text-xs tabular-nums text-muted-foreground">{{
					formatPercentage(entry.value)
				}}</span>
			</span>
		</li>
	</ul>
</template>

<script setup lang="ts">
import type { DashboardChartEntry } from '~/types/app'

const props = defineProps<{
	entries: DashboardChartEntry[]
	pending?: boolean
	total: number
	ariaLabel: string
	compact?: boolean
	columns?: 1 | 2
	fullWidthKey?: string
}>()

const { locale } = useAppI18n()
const percentageFormat = computed(
	() =>
		new Intl.NumberFormat(locale.value, {
			style: 'percent',
			maximumFractionDigits: 1,
		}),
)
const formatPercentage = (value: number) =>
	percentageFormat.value.format(props.total > 0 ? value / props.total : 0)
</script>
