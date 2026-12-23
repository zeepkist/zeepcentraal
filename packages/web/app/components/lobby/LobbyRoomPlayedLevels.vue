<script setup lang="ts">
import {
	Zc_LobbyPlayedLevelsDocument,
	Zc_LobbyPlayedLevelsLiveDocument,
} from '@zeepkist/graphql/generated'

import { mapLobbyPage } from '~/utils/lobbyAnalytics'
import { isWorkshopId } from '~/utils/workshop'

const props = defineProps<{ roomId: string }>()
const { t } = useAppI18n()
const pagination = useCursorPagination(24, 'levels')
const variables = computed(() => ({ id: props.roomId, ...pagination.variables.value }))
const { data, error, fetching } = useLobbyOperation(
	Zc_LobbyPlayedLevelsDocument,
	Zc_LobbyPlayedLevelsLiveDocument,
	variables,
)
const levels = computed(() =>
	(data.value?.lobbyPlayedLevels?.nodes ?? []).map((level) => {
		const workshopId = String(level.workshopId)
		return {
			...level,
			to: level.xxHash
				? `/level/${level.xxHash}`
				: isWorkshopId(workshopId)
					? `/workshop/${workshopId}`
					: undefined,
		}
	}),
)
const page = computed(() => mapLobbyPage(data.value?.lobbyPlayedLevels?.pageInfo))
</script>

<template>
	<section class="space-y-4" aria-labelledby="lobby-played-levels">
		<h2 id="lobby-played-levels" class="text-xl font-semibold">
			{{ t('lobby.analytics.levelsPlayedLabel') }}
		</h2>
		<DataState
			:pending="fetching && !data"
			:error="!data ? error?.message : null"
			:empty="!!data && !levels.length"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('lobby.analytics.noObservedLevels')"
		>
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
				<LevelCardFrame
					v-for="level in levels"
					:key="JSON.stringify([level.levelUid, level.workshopId])"
					class="transition-colors hover:border-primary/50"
				>
					<template #media
						><ShowcaseMedia
							:image-url="level.imageUrl"
							lazy
							sizes="100vw sm:50vw lg:33vw xl:25vw"
					/></template>
					<NuxtLink
						v-if="level.to"
						:to="level.to"
						class="min-w-0 after:absolute after:inset-0 after:rounded-xl hover:text-primary focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
					>
						<strong class="block truncate">{{
							level.name ?? t('common.unavailable')
						}}</strong>
						<span
							v-if="level.authorName"
							class="block truncate text-sm text-muted-foreground"
							>{{ level.authorName }}</span
						>
					</NuxtLink>
					<div v-else class="min-w-0">
						<strong class="block truncate">{{
							level.name ?? t('common.unavailable')
						}}</strong>
						<span
							v-if="level.authorName"
							class="block truncate text-sm text-muted-foreground"
							>{{ level.authorName }}</span
						>
					</div>
				</LevelCardFrame>
			</div>
		</DataState>
		<WorkshopPagination :page="page" :pagination="pagination" :pending="fetching" />
	</section>
</template>
