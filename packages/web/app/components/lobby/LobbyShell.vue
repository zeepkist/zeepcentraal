<script setup lang="ts">
import { lobbyLabel } from '~/utils/lobbyLabels'

const { t } = useAppI18n()
const route = useRoute()
const links = computed(() =>
	[
		{ to: '/lobby', key: 'live' },
		{ to: '/lobby/stats', key: 'statistics' },
		{ to: '/lobby/history', key: 'history' },
	].map(({ to, key }) => ({ to, label: t(lobbyLabel(key)), active: route.path === to })),
)
</script>

<template>
	<ShowcasePage class="max-w-7xl">
		<PageHeader title-only :title="t('pages.lobby.title')" />
		<div class="flex flex-wrap items-center gap-3">
			<SectionNavigation :label="t('lobby.analytics.navigation')" :links="links" />
			<div v-if="$slots.navigationActions" class="ml-auto">
				<slot name="navigationActions" />
			</div>
		</div>
		<slot />
	</ShowcasePage>
</template>
