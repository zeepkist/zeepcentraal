<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'
import { tournamentPath } from '~/utils/tournament'

const props = defineProps<{ type: TrackTournamentType; title: string; view?: 'archive' | 'overall' }>()
const { t } = useAppI18n()
const linkFor = (type: TrackTournamentType) => tournamentPath(type, props.view)
const pages = computed(() => ([
	{ view: undefined, label: t('tournaments.overall.currentEvent') },
	{ view: 'overall', label: t('tournaments.overall.title') },
	{ view: 'archive', label: t('tournaments.history') },
] as const).map(({ view, label }) => ({ label, to: tournamentPath(props.type, view), active: props.view === view })))
</script>

<template>
	<header>
		<p class="mt-2 text-3xl font-bold text-foreground md:text-4xl">{{ title }}</p>
		<div class="mt-3 flex items-center justify-between gap-1 sm:mt-4 sm:gap-4">
			<SectionNavigation :label="t('tournaments.overall.navigation')" :links="pages" />
			<TournamentFormatSwitcher :model-value="type" :link-for="linkFor" class="self-end" />
		</div>
	</header>
</template>
