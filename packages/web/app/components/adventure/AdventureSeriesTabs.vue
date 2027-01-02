<template>
	<nav ref="navigation" class="min-w-0 grow" :aria-label="label">
		<SectionNavigation v-slot="{ listClass, itemClass }" :label="label">
			<div
				class="h-full"
				:class="[tabsUi.list, listClass]"
				role="tablist"
				:aria-label="label"
			>
				<NuxtLink
					v-for="item in items"
					:key="item.slug ?? 'global'"
					:id="`adventure-series-${item.slug ?? 'global'}`"
					:to="item.slug ? `/adventure/${item.slug}` : '/adventure'"
					:prefetch="false"
					role="tab"
					:aria-selected="activeSlug === item.slug"
					:data-state="activeSlug === item.slug ? 'active' : undefined"
					aria-controls="adventure-series-panel"
					:class="[itemClass, item.width]"
					class="shrink-0 whitespace-nowrap aria-selected:border-primary aria-selected:text-highlighted"
				>
					{{ item.label }}
				</NuxtLink>
			</div>
		</SectionNavigation>
	</nav>
</template>

<script setup lang="ts">
import type { AdventureSeriesDefinition } from '~/utils/adventureSeries'

const props = defineProps<{
	series: readonly AdventureSeriesDefinition[]
	activeSlug?: string
	label: string
	globalLabel: string
}>()

const items = computed(() => [
	{ slug: undefined, label: props.globalLabel, width: 'min-w-11 sm:min-w-14' },
	...props.series.map(({ slug, key }) => ({
		slug,
		label: key,
		width: key.length === 1 ? 'w-3.5 sm:w-4' : 'w-6 sm:w-7',
	})),
])
const navigation = useTemplateRef<HTMLElement>('navigation')
const tabsUi = useScrollableTabs(navigation, () => props.activeSlug, items)
</script>
