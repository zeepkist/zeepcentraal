<script setup lang="ts">
import type { VoteDistributionCounts, VoteDistributionValue } from '~/utils/voteDistribution'

const props = defineProps<{
	counts: VoteDistributionCounts
	interactive?: boolean
	pending?: boolean
	selected?: number | null
}>()
defineEmits<{ rate: [value: VoteDistributionValue] }>()
const { t, locale } = useAppI18n()
const format = computed(() => getNumberFormatter(locale.value))
const options = computed(
	() =>
		[
			{
				value: -2,
				label: '--',
				icon: 'mood-angry-filled',
				tone: 'text-red-600 dark:text-red-400',
				segment: 'bg-red-600',
				description: t('ratings.veryNegative'),
			},
			{
				value: -1,
				label: '-',
				icon: 'mood-sad-filled',
				tone: 'text-red-500 dark:text-red-300',
				segment: 'bg-red-300',
				description: t('ratings.negative'),
			},
			{
				value: 0,
				label: '-+',
				icon: 'mood-empty-filled',
				tone: 'text-amber-600 dark:text-amber-300',
				segment: 'bg-amber-400',
				description: t('ratings.neutral'),
			},
			{
				value: 1,
				label: '+',
				icon: 'mood-smile-filled',
				tone: 'text-lime-600 dark:text-lime-300',
				segment: 'bg-lime-300',
				description: t('ratings.positive'),
			},
			{
				value: 2,
				label: '++',
				icon: 'mood-happy-filled',
				tone: 'text-green-600 dark:text-green-400',
				segment: 'bg-green-500',
				description: t('ratings.veryPositive'),
			},
		] as const,
)
const segments = computed(() => options.value.filter(({ value }) => props.counts[value] > 0))
</script>

<template>
	<div class="grid gap-3 rounded-xl border border-border bg-card p-4">
		<div class="flex h-2 gap-px overflow-hidden rounded-full bg-muted" aria-hidden="true">
			<span
				v-for="option in segments"
				:key="option.value"
				:class="option.segment"
				:style="{ flex: counts[option.value] }"
			/>
		</div>
		<div class="grid grid-cols-5 gap-1">
			<template v-for="option in options" :key="option.value">
				<button
					v-if="interactive"
					type="button"
					:disabled="pending"
					:aria-pressed="option.value === selected"
					:title="option.description"
					class="flex min-w-0 flex-col items-center gap-0.5 rounded-md border border-border px-0.5 py-1 text-xs hover:bg-muted"
					:class="[
						option.tone,
						option.value === selected && 'bg-muted ring-1 ring-current',
					]"
					@click="$emit('rate', option.value)"
				>
					<TablerIcon :name="option.icon" class="size-6" />
					<strong>{{ option.label }}</strong>
					<span class="max-w-full wrap-anywhere text-muted-foreground tabular-nums">{{
						format.format(counts[option.value])
					}}</span>
				</button>
				<div
					v-else
					:title="option.description"
					:class="option.tone"
					class="flex min-w-0 flex-col items-center gap-0.5 rounded-md border border-border px-0.5 py-1 text-xs"
				>
					<TablerIcon :name="option.icon" class="size-6" />
					<strong>{{ option.label }}</strong>
					<span class="max-w-full wrap-anywhere text-muted-foreground tabular-nums">{{
						format.format(counts[option.value])
					}}</span>
				</div>
			</template>
		</div>
		<slot />
	</div>
</template>
