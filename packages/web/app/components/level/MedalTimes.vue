<template>
	<div class="grid grid-cols-2 gap-2">
		<div
			v-for="medal in medals"
			:key="medal.key"
			:class="{ 'col-span-2': medal.key === 'phantom' }"
			class="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-card p-2.5"
		>
			<NuxtImg
				:src="medal.src"
				:alt="`${medal.label} medal`"
				format="avif"
				width="48"
				height="48"
				densities="1x 2x"
				class="size-7 shrink-0 object-contain"
			/>
			<div class="min-w-0">
				<p class="text-sm text-muted-foreground">{{ medal.label }}</p>
				<p
					class="font-bold tabular-nums"
					:class="{ 'text-xs text-muted-foreground': medal.time == null }"
				>
					{{ medal.time == null ? pendingLabel : formatTime(medal.time) }}
				</p>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core'

import type { MedalTimes } from '~/types/app'
import { formatMedalSettlementDuration, MEDALS } from '~/utils/medals'

const props = defineProps<{
	times: Partial<MedalTimes>
	labels: { author: string; gold: string; silver: string; bronze: string }
}>()

const { t } = useAppI18n()
const initialNow = useState('medal-status-now', () => Date.now())
const clock = shallowRef(initialNow.value)
const remaining = computed(() => Date.parse(props.times.dueAt ?? '') - clock.value)
const timer = useIntervalFn(
	() => {
		clock.value = Date.now()
		if (!(remaining.value > 0)) timer.pause()
	},
	1000,
	{ immediate: false },
)

function updateClock() {
	clock.value = Date.now()
	if (remaining.value > 0) timer.resume()
	else timer.pause()
}
onMounted(updateClock)
watch(() => props.times.dueAt, updateClock)
const pendingLabel = computed(() => {
	if (!props.times.dueAt) {
		const count = Math.max(0, 10 - (props.times.eligiblePbCount ?? 0))
		return count ? t('medals.authorMedalsToUnlock', { count }, count) : t('medals.calculating')
	}
	return remaining.value > 0
		? t('medals.settlesIn', { duration: formatMedalSettlementDuration(remaining.value, true) })
		: t('medals.calculating')
})
const medals = computed(() =>
	MEDALS.map((medal) => ({
		...medal,
		label:
			medal.key === 'phantom' || medal.key === 'expert' || medal.key === 'apex'
				? t(medal.labelKey)
				: props.labels[medal.key],
		time: props.times[medal.key],
	})).filter(({ key, time }) => time != null || key === 'apex' || key === 'expert'),
)

function formatTime(seconds: number) {
	const minutes = Math.floor(seconds / 60)
	return `${minutes}:${(seconds - minutes * 60).toFixed(3).padStart(6, '0')}`
}
</script>
