<template>
	<ShowcasePage>
		<TournamentFormatNavigation
			:type="type"
			:title="title"
			:view="fromOverall ? 'overall' : 'archive'"
		/>
		<TournamentEvent :type="type" :slug="slug" :title="title" detail-page>
			<template #actions>
				<UButton
					:to="tournamentPath(type, fromOverall ? 'overall' : 'archive')"
					color="neutral"
					variant="ghost"
					icon="i-tabler-chevron-left"
				>
					{{ t(fromOverall ? 'tournaments.overall.title' : 'tournaments.history') }}
				</UButton>
			</template>
		</TournamentEvent>
	</ShowcasePage>
</template>

<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'
import { tournamentPath, validTournamentSlug } from '~/utils/tournament'

const props = defineProps<{ type: TrackTournamentType; title: string }>()
const route = useRoute<'totm-slug' | 'totw-slug' | 'totd-slug'>()
const { t } = useAppI18n()
const fromOverall = computed(() => route.query.from === 'overall')
const rawSlug = route.params.slug
const slug =
	typeof rawSlug === 'string' && validTournamentSlug(props.type, rawSlug) ? rawSlug : null
if (!slug) throw createError({ statusCode: 404, statusMessage: 'Tournament not found' })
</script>
