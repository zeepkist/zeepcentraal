<template>
	<div v-if="compact" class="px-2 py-2 tabular-nums sm:px-3">
		<span
			class="block truncate font-semibold"
			:title="points == null ? notRankedLabel : compactNumber.format(points)"
			>{{ points == null ? '—' : compactNumber.format(points) }}</span
		>
		<span
			class="block h-4 whitespace-nowrap text-xs text-muted-foreground"
			:title="
				decayMultiplier == null
					? undefined
					: decayLabel.replace('{percentage}', percentage.format(decayMultiplier))
			"
			>{{ decayMultiplier == null ? '' : percentage.format(decayMultiplier) }}</span
		>
	</div>
	<UTooltip
		v-else-if="points != null && decayMultiplier != null"
		:text="decayLabel.replace('{percentage}', precisePercentage.format(decayMultiplier))"
	>
		<div class="w-full px-4 py-3 tabular-nums">
			<span class="font-bold">{{ number.format(points) }}</span>
			<span
				class="text-xs text-muted-foreground/70 ml-1"
				:aria-label="decayLabel.replace('{percentage}', percentage.format(decayMultiplier))"
			>
				({{ percentage.format(decayMultiplier) }})
			</span>
		</div>
	</UTooltip>
	<div v-else-if="points != null" class="w-full px-4 py-3 font-bold tabular-nums">
		{{ number.format(points) }}
	</div>
	<div v-else class="w-full px-4 py-3 text-muted-foreground">
		{{ notRankedLabel }}
	</div>
</template>

<script setup lang="ts">
import { createDecayPercentageFormatter } from '~/utils/decayPercentage'

const props = defineProps<{
	points?: number | null
	decayMultiplier?: number | null
	notRankedLabel: string
	decayLabel: string
	compact?: boolean
}>()

const { locale } = useAppI18n()
const number = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }))
const whole = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }))
const compactNumber = computed(() =>
	props.points != null && Math.abs(props.points) < 1 ? number.value : whole.value,
)
const percentage = computed(() => createDecayPercentageFormatter(locale.value))
const precisePercentage = computed(() => createDecayPercentageFormatter(locale.value, 3, 3))
</script>
