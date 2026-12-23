<script setup lang="ts">
import { useQuery } from '@urql/vue'
import { Zc_LobbyRoomCoverDocument } from '@zeepkist/graphql/generated'

import type { LobbyRoom } from '~/utils/lobbyAnalytics'
import { lobbyLabel } from '~/utils/lobbyLabels'
import { isWorkshopId } from '~/utils/workshop'

const props = defineProps<{ room: LobbyRoom; facts: [string, string][] }>()
const { t, locale } = useAppI18n()
const workshopId = computed(() => props.room.levelWorkshopId ?? '0')
const levelName = computed(() => props.room.levelName ?? '')
const cover = useQuery({
	query: Zc_LobbyRoomCoverDocument,
	variables: computed(() => ({ workshopId: workshopId.value, levelName: levelName.value })),
	pause: computed(() => !props.room.isPublic || !isWorkshopId(workshopId.value)),
})
const thumbnail = computed(() => {
	const workshop = cover.data.value?.workshopItem
	if (!props.room.isPublic || !workshop || String(workshop.workshopId) !== workshopId.value)
		return undefined
	const level =
		cover.operation.value?.variables.levelName === levelName.value
			? workshop.currentLevel?.nodes[0]?.imageUrl
			: undefined
	return level || workshop.imageUrl
})
const dateFields = new Set(['firstSeen', 'lastSeen', 'closedAt', 'peakTime'])

onServerPrefetch(async () => {
	if (!cover.isPaused.value) await cover
})
</script>

<template>
	<ShowcaseHeader fact-columns="responsive">
		<template #media><ShowcaseMedia :image-url="thumbnail" priority /></template>
		<ShowcaseTitle :title="room.roomName || t('common.unavailable')" />
		<div class="mt-3 space-y-3 text-sm text-muted-foreground">
			<p>
				{{ t('lobby.table.host') }}
				<NuxtLink
					v-if="room.host"
					:to="`/user/${room.host.steamId}`"
					class="font-medium text-primary hover:underline"
					>{{ room.host.steamName || t('lobby.analytics.unknownHost') }}</NuxtLink
				><span v-else>{{ t('lobby.analytics.unknownHost') }}</span>
			</p>
			<LobbyRoomLevel :room="room" />
			<LobbyRoomRoundSummary :room="room" />
		</div>
		<template #facts>
			<ShowcaseFact v-for="[key, value] in facts" :key="key" :label="t(lobbyLabel(key))">
				<NuxtTime
					v-if="dateFields.has(key) && value"
					:datetime="value"
					:locale="locale"
					date-style="short"
					time-style="short"
					:hour12="false"
				/>
				<template v-else>{{
					dateFields.has(key) ? t('common.unavailable') : value
				}}</template>
			</ShowcaseFact>
		</template>
	</ShowcaseHeader>
</template>
