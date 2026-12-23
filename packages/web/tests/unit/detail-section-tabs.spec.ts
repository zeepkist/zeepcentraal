import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

const component = readFileSync(
	new URL('../../app/components/common/DetailSectionTabs.vue', import.meta.url),
	'utf8',
)
const model = readFileSync(new URL('../../app/types/detailTabs.ts', import.meta.url), 'utf8')
const navigation = readFileSync(
	new URL('../../app/components/common/SectionNavigation.vue', import.meta.url),
	'utf8',
)
const tournament = readFileSync(
	new URL('../../app/components/tournament/TournamentFormatNavigation.vue', import.meta.url),
	'utf8',
)

describe('detail section tabs', () => {
	it('delegates keyboard and ARIA tab behavior to controlled NuxtUI tabs', () => {
		expect(component).toContain('<UTabs')
		expect(component).toContain('v-model="activeTab"')
		expect(component).toContain(':aria-label="label"')
		expect(component).toContain("emit('update:modelValue', value)")
		expect(component).not.toMatch(/ref\(/)
	})

	it('mounts panels on first visit and retains their state after tab changes', () => {
		expect(component).toContain(':unmount-on-hide="false"')
		expect(component).toContain('shallowReactive(new Set<T>([props.modelValue]))')
		expect(component).toContain('visitedTabs.add(value)')
		expect(component).toContain('v-if="visitedTabs.has(item.value)"')
		expect(component).toContain('v-for="item in items"')
		expect(component).toContain('#[item.value]')
		expect(component).toContain('<slot :name="item.value" />')
		expect(component).not.toMatch(/\$fetch|useFetch|useAsyncData|useQuery|useSubscription/)
	})

	it('shares tournament spacing and underline styling with detail tabs', () => {
		expect(component).toContain('<SectionNavigation')
		expect(tournament).toContain('<SectionNavigation')
		expect(navigation).toContain('border-b-2 border-transparent')
		expect(navigation).toContain('aria-[current=page]:border-primary')
		expect(component).toContain('data-[state=active]:border-primary')
		expect(component).toContain('useScrollableTabs(tabsRoot, activeTab, tabItems)')
		expect(model).toContain('value: T')
		expect(model).toContain('label: string')
	})
})
