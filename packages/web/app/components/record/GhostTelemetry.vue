<template>
	<section
		class="ghost-telemetry rounded-2xl border border-border bg-card/70 text-xs"
		:aria-label="t('pages.recordDetail.replay.telemetry.title')"
	>
		<div class="flex flex-wrap items-center justify-between gap-1 px-3 py-2 text-muted">
			<UButton
				v-if="duration > 5"
				size="xs"
				variant="soft"
				:color="zoomed ? 'primary' : 'neutral'"
				:icon="zoomed ? 'i-tabler-zoom-out' : 'i-tabler-zoom-in'"
				:aria-pressed="zoomed"
				@click="zoomed = !zoomed"
				>{{
					zoomed
						? t('pages.recordDetail.replay.telemetry.full')
						: t('pages.recordDetail.replay.telemetry.zoom')
				}}</UButton
			>
			<span class="flex-1 px-1">{{ t('pages.recordDetail.replay.telemetry.hint') }}</span>
			<span class="font-semibold tabular-nums text-highlighted">{{
				formatTime(currentTime)
			}}</span>
		</div>
		<div class="max-h-96 overflow-y-auto">
			<div
				v-for="{ run, paths, reading } in rows"
				:key="run.record.recordId"
				class="border-t border-border px-3 py-2"
				:class="{ 'bg-primary/5': selectedRecordId === run.record.recordId }"
			>
				<div class="mb-1.5 flex items-center gap-2 tabular-nums">
					<button
						type="button"
						class="flex min-w-0 items-center gap-2 rounded font-bold hover:text-primary focus-visible:outline-primary"
						:aria-pressed="selectedRecordId === run.record.recordId"
						@click="emit('select', run.record.recordId)"
					>
						<span
							class="size-2.5 shrink-0 rounded-full ring-1 ring-border"
							:style="{ backgroundColor: run.identity.bodyColor }"
						/>
						<span class="truncate">{{ run.identity.label }}</span>
						<TablerIcon
							v-if="selectedRecordId === run.record.recordId"
							name="focus-centered"
							class="size-4 shrink-0 text-primary"
						/>
					</button>
					<span class="text-muted"><RecordTime :time="run.record.time" /></span>
					<strong class="ml-auto shrink-0 text-sm text-sky-600 dark:text-sky-400">{{
						currentTime > run.record.time
							? t('pages.recordDetail.replay.telemetry.finished')
							: reading?.speed == null
								? empty
								: Math.round(reading.speed) + ' ' + unit
					}}</strong>
				</div>
				<div class="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-2 tabular-nums">
					<div class="flex h-[66px] flex-col text-[11px] font-medium">
						<div class="flex h-[43px] flex-col justify-between text-muted">
							<span>{{ scale.limit }} {{ unit }}</span
							><span>{{ scale.floor }}</span>
						</div>
						<span
							v-for="key in inputs"
							:key="key"
							class="flex h-3 items-center gap-1 leading-none"
							:class="reading?.[key] ? 'font-bold text-highlighted' : 'text-muted'"
						>
							<span
								class="size-2 rounded-sm"
								:class="[
									key === 'armsUp' ? 'bg-amber-500' : 'bg-rose-500',
									reading?.[key] ? 'ring-1 ring-highlighted' : 'opacity-50',
								]"
							/>
							{{ labels[key] }}
							<span class="sr-only">{{
								reading?.[key] === undefined
									? empty
									: reading[key]
										? t('pages.recordDetail.replay.telemetry.on')
										: t('pages.recordDetail.replay.telemetry.off')
							}}</span>
						</span>
					</div>
					<div class="relative h-[66px] rounded bg-elevated/50">
						<svg
							class="absolute inset-0 size-full overflow-hidden"
							viewBox="0 0 1000 66"
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							<path
								d="M0 2H1000M0 21H1000M0 40H1000M250 0V66M500 0V66M750 0V66"
								fill="none"
								stroke="currentColor"
								class="text-muted opacity-20"
								vector-effect="non-scaling-stroke"
							/>
							<path
								:d="paths.speed"
								class="text-sky-600 dark:text-sky-400"
								stroke="currentColor"
								fill="none"
								stroke-width="2"
								stroke-linejoin="round"
								vector-effect="non-scaling-stroke"
							/>
							<path
								d="M0 49H1000M0 61H1000"
								class="text-muted opacity-10"
								stroke="currentColor"
								stroke-width="8"
							/>
							<path
								v-if="paths.armsUp"
								:d="paths.armsUp"
								stroke="currentColor"
								stroke-width="8"
								class="text-amber-500"
							/>
							<path
								v-if="paths.braking"
								:d="paths.braking"
								stroke="currentColor"
								stroke-width="8"
								class="text-rose-500"
							/>
						</svg>
						<span
							v-if="!paths.speed"
							class="absolute inset-x-0 top-2 text-center text-muted"
							>{{ t('pages.recordDetail.replay.telemetry.noSpeed') }}</span
						>
						<span
							v-for="(key, i) in inputs"
							:key="key"
							class="absolute inset-x-0 text-center text-[10px] leading-3 text-muted"
							:style="{ top: 43 + i * 12 + 'px' }"
							>{{ paths[key] === null ? empty : '' }}</span
						>
						<div
							class="absolute inset-y-0 right-0 bg-default/70"
							:style="{ left: percent(run.record.time) + '%' }"
						/>
						<div
							class="absolute inset-y-0 w-px bg-inverted"
							:style="{ left: percent(currentTime) + '%' }"
						>
							<span
								v-if="reading?.speed != null"
								class="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-500 ring-1 ring-default"
								:style="{
									top: telemetryY(reading.speed, scale.limit, scale.floor) + 'px',
								}"
							/>
						</div>
						<input
							type="range"
							:min="windowStart"
							:max="windowEnd"
							step="0.001"
							:value="currentTime"
							:aria-label="
								t('pages.recordDetail.replay.telemetry.seek', {
									name: run.identity.label,
								})
							"
							:aria-valuetext="formatTime(currentTime)"
							class="absolute inset-0 size-full cursor-crosshair appearance-none bg-transparent focus-visible:outline-2 focus-visible:outline-primary"
							@input="emit('seek', Number(($event.target as HTMLInputElement).value))"
						/>
					</div>
					<div class="col-start-2 mt-1 flex justify-between text-[10px] text-muted">
						<span v-for="tick in [0, 0.5, 1]" :key="tick">{{
							formatTime(windowStart + tick * (windowEnd - windowStart))
						}}</span>
					</div>
				</div>
			</div>
		</div>
	</section>
</template>
<script setup lang="ts">
import type { LoadedPlaybackGhost } from '~/types/ghost'
import { interpolateGhostFrame } from '~/utils/ghostScene'
import {
	telemetryPaths,
	telemetryReading,
	telemetrySamples,
	telemetryScale,
	telemetryWindow,
	telemetryY,
} from '~/utils/ghostTelemetry'
import { formatTime } from '~/utils/recordTime'
const props = defineProps<{
	ghosts: LoadedPlaybackGhost[]
	selectedRecordId: number | null
	currentTime: number
	duration: number
	labels: { armsUp: string; braking: string; unit: string }
}>()
const emit = defineEmits<{ seek: [time: number]; select: [id: number] }>()
const { t } = useI18n()
const zoomed = ref(false)
const anchor = ref(0)
const range = computed(() => telemetryWindow(anchor.value, props.duration, zoomed.value))
const windowStart = computed(() => range.value.start)
const windowEnd = computed(() => range.value.end)
watch([zoomed, () => props.duration], () => {
	if (props.duration <= 5) zoomed.value = false
	anchor.value = props.currentTime
})
watch(
	() => props.currentTime,
	(time) => {
		if (time < windowStart.value || time > windowEnd.value) anchor.value = time
	},
)
function percent(time: number) {
	return Math.max(
		0,
		Math.min(100, (100 * (time - windowStart.value)) / (windowEnd.value - windowStart.value)),
	)
}
const inputs = ['armsUp', 'braking'] as const
const empty = computed(() => t('pages.recordDetail.telemetry.empty'))
const unit = computed(() => props.labels.unit)
const series = computed(() =>
	props.ghosts.map((run) => ({
		run,
		samples: telemetrySamples(run.ghost.frames, windowStart.value, windowEnd.value),
	})),
)
const scale = computed(() =>
	telemetryScale(
		series.value.map((row) => row.samples),
		zoomed.value,
	),
)
const charts = computed(() =>
	series.value.map(({ run, samples }) => ({
		run,
		paths: telemetryPaths(
			samples,
			windowEnd.value,
			scale.value.limit,
			windowStart.value,
			scale.value.floor,
		),
	})),
)
const rows = computed(() =>
	charts.value.map(({ run, paths }) => ({
		run,
		paths,
		reading: telemetryReading(
			interpolateGhostFrame(run.ghost.frames, props.currentTime),
			props.currentTime,
			run,
		),
	})),
)
</script>
<style scoped>
input::-webkit-slider-thumb {
	appearance: none;
	width: 1px;
	height: 66px;
	background: transparent;
}
input::-moz-range-thumb {
	width: 1px;
	height: 66px;
	background: transparent;
	border: 0;
}
</style>
