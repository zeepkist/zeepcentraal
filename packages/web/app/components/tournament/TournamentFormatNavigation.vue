<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'
import { tournamentPath } from '~/utils/tournament'

const props = defineProps<{ type: TrackTournamentType; title: string; view?: 'archive' | 'overall' }>()
const { t } = useAppI18n()
const formats = computed(() => [
	{ type: 2, label: t('tournaments.formats.day') },
	{ type: 0, label: t('tournaments.formats.week') },
	{ type: 1, label: t('tournaments.formats.month') },
] as const)
const pages = computed(() => [
	{ view: undefined, label: t('tournaments.overall.currentEvent') },
	{ view: 'overall', label: t('tournaments.overall.title') },
	{ view: 'archive', label: t('tournaments.history') },
] as const)
</script>

<template>
	<header>
		<p class="mt-2 text-3xl font-bold text-foreground md:text-4xl">{{ title }}</p>
		<div class="mt-3 flex items-center justify-between gap-1 sm:mt-4 sm:gap-4">
			<nav :aria-label="t('tournaments.overall.navigation')" class="flex min-w-0 gap-1 self-stretch sm:gap-7">
				<NuxtLink
					v-for="page in pages"
					:key="page.label"
					:to="tournamentPath(type, page.view)"
					:aria-current="view === page.view ? 'page' : undefined"
					class="flex items-center justify-center border-b-2 border-transparent px-0.5 py-2.5 text-center text-xs leading-tight font-bold text-muted-foreground hover:text-highlighted aria-[current=page]:border-primary aria-[current=page]:text-highlighted sm:px-0 sm:text-base"
				>{{ page.label }}</NuxtLink>
			</nav>
			<nav :aria-label="t('tournaments.formatNavigation')" class="flex shrink-0 self-end rounded-xl border border-border bg-card p-0.5 sm:gap-1 sm:p-1">
				<NuxtLink
					v-for="format in formats"
					:key="format.type"
					:to="tournamentPath(format.type, props.view)"
					:aria-current="type === format.type ? 'page' : undefined"
					class="rounded-lg px-1.5 py-1.5 text-xs font-bold text-muted-foreground hover:bg-muted hover:text-highlighted aria-[current=page]:bg-muted aria-[current=page]:text-highlighted sm:px-4 sm:text-sm"
				>{{ format.label }}</NuxtLink>
			</nav>
		</div>
	</header>
</template>
