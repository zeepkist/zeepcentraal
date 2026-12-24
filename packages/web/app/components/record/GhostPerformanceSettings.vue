<template>
	<UModal
		:portal="portal"
		:title="labels.title"
		:description="labels.description"
		:ui="{ content: 'max-w-md', body: 'space-y-4 sm:p-4', header: 'sm:px-4' }"
	>
		<UButton
			color="neutral"
			variant="soft"
			icon="i-tabler-adjustments-horizontal"
			:aria-label="labels.open"
		/>
		<template #body>
			<div class="grid grid-cols-2 gap-3">
				<UFormField :label="labels.frameRate">
					<USelect
						:portal="portal"
						:model-value="preferences.frameRate"
						:items="frameRateItems"
						class="w-full"
						@update:model-value="$emit('update:frameRate', $event as GhostFrameRate)"
					/>
				</UFormField>
				<UFormField :label="labels.quality">
					<USelect
						:portal="portal"
						:model-value="preferences.renderQuality"
						:items="qualityItems"
						class="w-full"
						@update:model-value="
							$emit('update:renderQuality', $event as GhostRenderQuality)
						"
					/>
				</UFormField>
			</div>
			<div class="space-y-3 rounded-xl border border-border bg-muted/40 p-3">
				<USwitch
					:model-value="geometryEnabled"
					:label="labels.blockGeometry"
					:disabled="!canLoadProtectedMeshes"
					@update:model-value="$emit('update:showLevelGeometry', Boolean($event))"
				/>
				<USwitch
					:model-value="geometryEnabled && preferences.paintMode === 'physics'"
					:label="labels.physicsSurfaces"
					:disabled="!geometryEnabled"
					@update:model-value="$emit('update:paintMode', $event ? 'physics' : 'material')"
				/>
				<USeparator />
				<USwitch
					:model-value="preferences.showGhostTrails"
					:label="labels.ghostTrails"
					@update:model-value="$emit('update:showGhostTrails', Boolean($event))"
				/>
				<USwitch
					v-for="key in overlays"
					:key="key"
					:model-value="preferences[key]"
					:label="overlayLabels[key]"
					:disabled="key === 'checkpointVolumes' && !canLoadProtectedMeshes"
					@update:model-value="$emit('update:overlay', key, Boolean($event))"
				/>
			</div>
			<div class="rounded-xl border border-border bg-muted/40 p-3">
				<div class="flex items-center justify-between gap-3">
					<div>
						<p class="text-sm font-semibold text-highlighted">{{ labels.cache }}</p>
						<p class="mt-0.5 text-xs text-muted">
							{{ cacheLabel }}
						</p>
					</div>
					<UButton
						color="neutral"
						variant="ghost"
						size="sm"
						icon="i-tabler-trash"
						:loading="cachePending"
						:disabled="!cacheStats?.entryCount"
						@click="$emit('clearCache')"
					>
						{{ labels.clearCache }}
					</UButton>
				</div>
			</div>
		</template>
	</UModal>
</template>

<script setup lang="ts">
import type {
	GhostFrameRate,
	GhostPaintMode,
	GhostPerformancePreferences,
	GhostRenderQuality,
} from '~/types/ghost'
import type { GhostBinaryCacheStats } from '~/utils/ghostBinaryCache.client'

const overlays = ['checkpointVolumes', 'crossingMarkers', 'cameraCutout'] as const

const props = withDefaults(
	defineProps<{
		portal?: boolean | string
		preferences: GhostPerformancePreferences
		cacheStats: GhostBinaryCacheStats | null
		cachePending: boolean
		labels: {
			open: string
			title: string
			description: string
			frameRate: string
			quality: string
			auto: string
			fps30: string
			fps60: string
			performance: string
			balanced: string
			qualityHigh: string
			blockGeometry: string
			physicsSurfaces: string
			ghostTrails: string
			cache: string
			cacheValue: (entries: string, size: string) => string
			clearCache: string
			unavailable: string
		}
	}>(),
	{ portal: true },
)

defineEmits<{
	'update:paintMode': [value: GhostPaintMode]
	'update:frameRate': [value: GhostFrameRate]
	'update:renderQuality': [value: GhostRenderQuality]
	'update:showLevelGeometry': [value: boolean]
	'update:showGhostTrails': [value: boolean]
	'update:overlay': [key: (typeof overlays)[number], value: boolean]
	clearCache: []
}>()

const { locale, t } = useAppI18n()
const overlayLabels = computed(() => ({
	checkpointVolumes: t('pages.recordDetail.performance.checkpointVolumes'),
	crossingMarkers: t('pages.recordDetail.performance.crossingMarkers'),
	cameraCutout: t('pages.recordDetail.performance.cameraCutout'),
}))
const canLoadProtectedMeshes = useGhostGeometryAccess()
const geometryEnabled = computed(
	() => canLoadProtectedMeshes.value && props.preferences.showLevelGeometry,
)
const number = computed(() => new Intl.NumberFormat(locale.value))
const bytes = computed(
	() =>
		new Intl.NumberFormat(locale.value, {
			style: 'unit',
			unit: 'megabyte',
			maximumFractionDigits: 1,
		}),
)
const frameRateItems = computed(() => [
	{ label: props.labels.auto, value: 'auto' },
	{ label: props.labels.fps30, value: 30 },
	{ label: props.labels.fps60, value: 60 },
])
const qualityItems = computed(() => [
	{ label: props.labels.auto, value: 'auto' },
	{ label: props.labels.performance, value: 'performance' },
	{ label: props.labels.balanced, value: 'balanced' },
	{ label: props.labels.qualityHigh, value: 'quality' },
])
const cacheLabel = computed(() => {
	const stats = props.cacheStats
	if (!stats) return props.labels.unavailable
	return props.labels.cacheValue(
		number.value.format(stats.entryCount),
		bytes.value.format(stats.totalBytes / 1_000_000),
	)
})
</script>
