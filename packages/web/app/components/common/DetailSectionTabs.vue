<template>
	<section ref="tabsRoot" class="min-w-0 max-w-full" :aria-label="label">
		<SectionNavigation v-slot="{ listClass, itemClass }" :label="label">
			<UTabs
				v-model="activeTab"
				:items="tabItems"
				:aria-label="label"
				:unmount-on-hide="false"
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
				<template v-for="item in items" :key="item.value" #[item.value]>
					<div v-if="visitedTabs.has(item.value)" class="space-y-8 lg:space-y-10">
						<slot :name="item.value" />
					</div>
				</template>
			</UTabs>
		</SectionNavigation>
	</section>
</template>

<script setup lang="ts" generic="T extends string">
import type { DetailSectionTabItem } from '~/types/detailTabs'

const props = defineProps<{
	modelValue: T
	items: Array<DetailSectionTabItem<T>>
	label: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()
const tabsRoot = useTemplateRef<HTMLElement>('tabsRoot')
const visitedTabs = shallowReactive(new Set<T>([props.modelValue]))

const activeTab = computed<T>({
	get: () => props.modelValue,
	set: (value) => {
		visitedTabs.add(value)
		emit('update:modelValue', value)
	},
})

watch(
	() => props.modelValue,
	(value) => visitedTabs.add(value),
)

const tabItems = computed(() =>
	props.items.map((item) => ({
		label: item.label,
		slot: item.value,
		value: item.value,
	})),
)

const tabsUi = useScrollableTabs(tabsRoot, activeTab, tabItems)
</script>
