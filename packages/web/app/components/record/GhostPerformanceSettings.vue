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
						@update:model-value="performance.setFrameRate($event as GhostFrameRate)"
					/>
				</UFormField>
				<UFormField :label="labels.quality">
					<USelect
						:portal="portal"
						:model-value="preferences.renderQuality"
						:items="qualityItems"
						class="w-full"
						@update:model-value="
							performance.setRenderQuality($event as GhostRenderQuality)
						"
					/>
				</UFormField>
			</div>
			<div class="space-y-3 rounded-xl border border-border bg-muted/40 p-3">
				<USwitch
					:model-value="geometryEnabled"
					:label="labels.blockGeometry"
					:disabled="!canLoadProtectedMeshes"
					@update:model-value="performance.setShowLevelGeometry(Boolean($event))"
				/>
				<USwitch
					:model-value="geometryEnabled && preferences.paintMode === 'physics'"
					:label="labels.physicsSurfaces"
					:disabled="!geometryEnabled"
					@update:model-value="performance.setPaintMode($event ? 'physics' : 'material')"
				/>
				<USeparator />
				<USwitch
					:model-value="preferences.showGhostTrails"
					:label="labels.ghostTrails"
					@update:model-value="performance.setShowGhostTrails(Boolean($event))"
				/>
				<USwitch
					v-for="key in overlays"
					:key="key"
					:model-value="preferences[key]"
					:label="overlayLabels[key]"
					:disabled="key === 'checkpointVolumes' && !canLoadProtectedMeshes"
					@update:model-value="performance.setOverlay(key, Boolean($event))"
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
						:loading="performance.cachePending.value"
						:disabled="!performance.cacheStats.value?.entryCount"
						@click="performance.clearCache()"
					>
						{{ labels.clearCache }}
					</UButton>
				</div>
			</div>
		</template>
	</UModal>
</template>

<script setup lang="ts">
import type { GhostFrameRate, GhostRenderQuality } from '~/types/ghost'

const overlays = ['checkpointVolumes', 'crossingMarkers', 'cameraCutout'] as const

const props = withDefaults(
	defineProps<{
		portal?: boolean | string
		performance: ReturnType<typeof useGhostPerformancePreferences>
	}>(),
	{ portal: true },
)
const preferences = computed(() => props.performance.preferences.value)
const { locale, t } = useAppI18n()
const labels = computed(() => ({
	open: t('pages.recordDetail.performance.open'),
	title: t('pages.recordDetail.performance.title'),
	description: t('pages.recordDetail.performance.description'),
	frameRate: t('pages.recordDetail.performance.frameRate'),
	quality: t('pages.recordDetail.performance.quality'),
	auto: t('common.auto'),
	fps30: t('pages.recordDetail.replay.frameRate', { value: 30 }),
	fps60: t('pages.recordDetail.replay.frameRate', { value: 60 }),
	performance: t('pages.recordDetail.performance.performance'),
	balanced: t('pages.recordDetail.performance.balanced'),
	qualityHigh: t('pages.recordDetail.performance.qualityHigh'),
	physicsSurfaces: t('pages.recordDetail.performance.physicsSurfaces'),
	blockGeometry: t('pages.recordDetail.performance.blockGeometry'),
	ghostTrails: t('pages.recordDetail.performance.ghostTrails'),
	cache: t('pages.recordDetail.performance.cache'),
	cacheValue: (entries: string, size: string) =>
		t('pages.recordDetail.performance.cacheValue', { entries, size }),
	clearCache: t('pages.recordDetail.performance.clearCache'),
	unavailable: t('common.unavailable'),
}))
const overlayLabels = computed(() => ({
	checkpointVolumes: t('pages.recordDetail.performance.checkpointVolumes'),
	crossingMarkers: t('pages.recordDetail.performance.crossingMarkers'),
	cameraCutout: t('pages.recordDetail.performance.cameraCutout'),
}))
const canLoadProtectedMeshes = useGhostGeometryAccess()
const geometryEnabled = computed(
	() => canLoadProtectedMeshes.value && preferences.value.showLevelGeometry,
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
	{ label: labels.value.auto, value: 'auto' },
	{ label: labels.value.fps30, value: 30 },
	{ label: labels.value.fps60, value: 60 },
])
const qualityItems = computed(() => [
	{ label: labels.value.auto, value: 'auto' },
	{ label: labels.value.performance, value: 'performance' },
	{ label: labels.value.balanced, value: 'balanced' },
	{ label: labels.value.qualityHigh, value: 'quality' },
])
const cacheLabel = computed(() => {
	const stats = props.performance.cacheStats.value
	if (!stats) return labels.value.unavailable
	return labels.value.cacheValue(
		number.value.format(stats.entryCount),
		bytes.value.format(stats.totalBytes / 1_000_000),
	)
})
</script>
