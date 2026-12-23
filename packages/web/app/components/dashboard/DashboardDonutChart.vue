<template>
	<div :class="layoutClass">
		<div
			class="telemetry-donut relative overflow-hidden rounded-xl"
			:class="
				stackedLegend
					? 'mx-auto w-4/5 max-w-60 min-w-0'
					: [
							compact ? 'min-h-40' : 'min-h-56',
							'from-primary/5 via-transparent to-secondary/5',
						]
			"
			@pointermove.passive="moveTooltip"
			@pointerdown.passive="moveTooltip"
			@pointerleave="hover = null"
		>
			<div
				v-if="!stackedLegend"
				class="pointer-events-none absolute inset-1/4 rounded-full bg-primary/10 blur-3xl"
			/>
			<div
				v-if="pending"
				class="grid place-items-center"
				:class="[stackedLegend ? 'aspect-square' : compact ? 'h-40' : 'h-56']"
				aria-hidden="true"
			>
				<div
					v-if="half"
					class="aspect-[2] rounded-t-full border-[14px] border-b-0 border-muted"
					:class="compact ? 'w-[140px]' : 'w-48'"
				>
					<USkeleton class="mx-auto mt-7 h-4 w-12" />
				</div>
				<div
					v-else
					class="grid aspect-square place-items-center rounded-full border-[14px] border-muted"
					:class="stackedLegend ? 'w-full' : compact ? 'w-[124px]' : 'w-44'"
				>
					<USkeleton class="h-4 w-12" />
				</div>
			</div>
			<DonutChart
				v-else
				:class="{ 'aspect-square h-auto!': stackedLegend }"
				:data="chartValues"
				:categories="categories"
				:corner-radius="5"
				:height="chartHeight"
				:arc-width="arcWidth"
				:pad-angle="3"
				:start-angle="half ? undefined : 450"
				:end-angle="half ? undefined : 90"
				:type="donutType"
				:duration="chartDuration"
				stroke="none"
				hide-tooltip
				hide-legend
			>
				<div
					class="flex flex-col items-center text-center"
					:class="compact ? 'max-w-24' : 'max-w-32'"
				>
					<span
						class="font-black tabular-nums leading-tight text-highlighted"
						:class="{
							'text-lg': !compact && !half,
							'text-lg pt-12': !compact && half,
							'text-2xl': stackedLegend,
							'text-sm': compact && !half && !stackedLegend,
							'text-sm pt-12': compact && half,
						}"
					>
						{{ totalLabel }}
					</span>
				</div>
			</DonutChart>
			<Teleport to="body">
				<div
					v-if="hover && hoveredEntry"
					role="tooltip"
					class="pointer-events-none fixed z-50"
					:style="{ left: `${hover.x}px`, top: `${hover.y}px` }"
				>
					<DashboardChartTooltip :entries="[hoveredEntry]" :total="total" />
				</div>
			</Teleport>
		</div>
		<DashboardChartLegend
			:entries="entries"
			:pending="pending"
			:total="total"
			:ariaLabel="ariaLabel"
			:compact="compact"
			:columns="stackedLegend ? 2 : 1"
			:full-width-key="fullWidthLegendKey"
		/>
	</div>
</template>

<script setup lang="ts">
import type { DonutType } from '#imports'
import type { DashboardChartEntry } from '~/types/app'

const props = withDefaults(
	defineProps<{
		entries: DashboardChartEntry[]
		pending?: boolean
		totalLabel: string
		ariaLabel: string
		half?: boolean
		compact?: boolean
		stackedLegend?: boolean
		distributionKey?: string
		fullWidthLegendKey?: string
	}>(),
	{ half: false, compact: false },
)

const stackedLegend = computed(
	() =>
		props.stackedLegend ||
		props.distributionKey === 'surface-distance' ||
		props.distributionKey === 'surface-time',
)
const layoutClass = computed(() =>
	stackedLegend.value
		? 'grid min-w-0 gap-3'
		: props.compact
			? 'grid items-center gap-3 sm:grid-cols-[minmax(8rem,0.8fr)_minmax(8rem,1.2fr)]'
			: 'grid items-center gap-5 md:grid-cols-[minmax(0,0.95fr)_minmax(13rem,1.05fr)]',
)
const chartHeight = computed(() => (props.compact ? 160 : 224))
const chartRadius = computed(() => (props.compact ? (props.half ? 70 : 62) : props.half ? 96 : 88))
const arcWidth = computed(() =>
	stackedLegend.value ? 40 : props.compact ? (props.half ? 26 : 22) : props.half ? 34 : 30,
)
const donutType = computed(() => (props.half ? 'half' : 'full') as DonutType)
const chartDuration = useMotionDuration(650)
// v3's renderer measures sector padding in degrees, rather than radians.
const padAngle = (0.035 * 180) / Math.PI
const hover = shallowRef<{ x: number; y: number; key: string } | null>(null)
const hoveredEntry = computed(() => props.entries.find((entry) => entry.key === hover.value?.key))
const total = computed(() => props.entries.reduce((sum, entry) => sum + entry.value, 0))
const chartEntries = computed(() => props.entries.filter((entry) => entry.value !== 0))
const chartValues = computed(() => chartEntries.value.map((entry) => entry.value))
const categories = computed(() =>
	Object.fromEntries(
		chartEntries.value.map((entry) => [entry.key, { name: entry.label, color: entry.color }]),
	),
)

// v3's DonutChart exposes only its center slot; keep the shared tooltip in this wrapper.
function moveTooltip(event: PointerEvent) {
	const target = event.target
	if (!(target instanceof SVGPathElement) || !target.matches('.v-charts-sector')) {
		hover.value = null
		return
	}
	const container = event.currentTarget as HTMLElement
	const sectors = Array.from(container.querySelectorAll('.v-charts-sector'))
	const entry = chartEntries.value.filter((entry) => entry.value > 0)[sectors.indexOf(target)]
	if (!entry) {
		hover.value = null
		return
	}
	hover.value = {
		x: Math.max(16, Math.min(event.clientX + 12, window.innerWidth - 256)),
		y: Math.max(16, Math.min(event.clientY + 12, window.innerHeight - 112)),
		key: entry.key,
	}
}
watch(
	() => props.entries,
	() => {
		hover.value = null
	},
)
</script>
