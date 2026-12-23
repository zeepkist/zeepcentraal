<template>
	<section ref="tabsRoot" class="min-w-0 max-w-full" :aria-label="labels.label">
		<SectionNavigation v-slot="{ listClass, itemClass }" :label="labels.label">
			<UTabs
				v-model="activeTab"
				:items="items"
				:aria-label="labels.label"
				color="primary"
				variant="link"
				class="min-w-0 w-full max-w-full gap-0"
				:ui="{
					...tabsUi,
					list: `${tabsUi.list} ${listClass} m-0 border-0 p-0`,
					trigger: `${tabsUi.trigger} ${itemClass} min-h-0 rounded-none data-[state=inactive]:text-muted-foreground hover:data-[state=inactive]:not-disabled:text-highlighted data-[state=active]:border-primary data-[state=active]:text-highlighted`,
					indicator: 'hidden',
					content: 'pt-6 outline-none',
				}"
			>
				<template #telemetry>
					<div v-if="activeTab === 'telemetry'" class="space-y-8">
						<slot name="telemetry" />
					</div>
				</template>
				<template #charts>
					<div v-if="activeTab === 'charts'" class="space-y-8">
						<slot name="charts" />
					</div>
				</template>
				<template #analysis>
					<div v-if="activeTab === 'analysis'" class="space-y-8">
						<slot name="analysis" />
					</div>
				</template>
				<template #improvement>
					<div v-if="activeTab === 'improvement'" class="space-y-8">
						<slot name="improvement" />
					</div>
				</template>
			</UTabs>
		</SectionNavigation>
	</section>
</template>

<script setup lang="ts">
const props = defineProps<{
	labels: {
		label: string
		telemetry: string
		charts: string
		analysis: string
		improvement: string
	}
}>()

type RecordAnalysisTab = 'telemetry' | 'charts' | 'analysis' | 'improvement'

const activeTab = defineModel<RecordAnalysisTab>({ default: 'telemetry' })
const tabsRoot = useTemplateRef<HTMLElement>('tabsRoot')
const items = computed(() => [
	{ label: props.labels.telemetry, slot: 'telemetry' as const, value: 'telemetry' as const },
	{ label: props.labels.charts, slot: 'charts' as const, value: 'charts' as const },
	{ label: props.labels.analysis, slot: 'analysis' as const, value: 'analysis' as const },
	{
		label: props.labels.improvement,
		slot: 'improvement' as const,
		value: 'improvement' as const,
	},
])
const tabsUi = useScrollableTabs(tabsRoot, activeTab, items)
</script>
