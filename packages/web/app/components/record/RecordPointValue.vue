<script setup lang="ts">
import { createDecayPercentageFormatter } from '~/utils/decayPercentage'
import { recordPointsRatio } from '~/utils/recordHistoryColumns'

const props = defineProps<{
	points?: number | null
	basePoints?: number | null
	decayMultiplier?: number | null
	notRankedLabel: string
	decayLabel: string
	compact?: boolean
	ranked?: boolean
}>()

const { locale, t } = useAppI18n()
const decimal = useFormatNumber('one-decimal')
const whole = useFormatNumber('integer')
const precise = useFormatNumber('precise')
const percentage = computed(() => createDecayPercentageFormatter(locale.value))
const precisePercentage = computed(() => createDecayPercentageFormatter(locale.value, 20))
const ratio = computed(() => recordPointsRatio(props.points, props.basePoints))
const multiplier = computed(
	() => ratio.value ?? (props.compact ? undefined : props.decayMultiplier),
)
const share = computed(() => {
	if (multiplier.value == null) return
	const percentage = precisePercentage.value.format(multiplier.value)
	if (ratio.value == null) return `${percentage} · ${props.decayLabel}`
	const base = precise(props.basePoints)
	return props.ranked
		? t('pages.records.table.rankedShare', { percentage, base })
		: t('pages.records.table.levelShare', { percentage, base })
})
</script>

<template>
	<UTooltip disable-hoverable-content :ui="{ content: 'h-auto py-2' }">
		<div class="tabular-nums" :class="compact ? 'px-2 py-[9px] sm:px-3' : 'w-full px-4 py-3'">
			<template v-if="compact">
				<span class="block truncate font-semibold">{{
					points == null ? '—' : Math.abs(points) < 1 ? decimal(points) : whole(points)
				}}</span>
				<span class="-mt-0.5 block h-4 whitespace-nowrap leading-4 text-muted-foreground">{{
					multiplier == null ? '' : percentage.format(multiplier)
				}}</span>
			</template>
			<template v-else-if="points != null">
				<span class="font-bold">{{ decimal(points) }}</span>
				<span v-if="multiplier != null" class="ml-1 text-muted-foreground/70">
					({{ percentage.format(multiplier) }})
				</span>
			</template>
			<span v-else class="text-muted-foreground">{{ notRankedLabel }}</span>
		</div>
		<template #content>
			<span v-if="points != null" class="tabular-nums">
				<strong class="block">{{
					ranked
						? t('pages.records.table.rankedPointsValue', { points: precise(points) })
						: t('pages.records.table.pointsValue', { points: precise(points) })
				}}</strong>
				<span v-if="share" class="block text-muted-foreground">{{ share }}</span>
			</span>
			<span v-else>{{ notRankedLabel }}</span>
		</template>
	</UTooltip>
</template>
