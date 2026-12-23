<script setup lang="ts">
import type { AdventureStanding } from '~/utils/adventureLeaderboard'
import { formatAdventureTime } from '~/utils/adventureLeaderboard'
import { DETAIL_TABLE_WIDTHS } from '~/utils/recordHistoryColumns'
import type { SupporterMap } from '~/utils/supporters'

defineProps<{
	entries: AdventureStanding[]
	viewerId?: number
	supporters?: SupporterMap
	expandedUserIds: ReadonlySet<number>
	series?: string
	pending?: boolean
}>()
defineEmits<{ toggle: [userId: number] }>()
const { t, locale } = useAppI18n()
const number = computed(() => getNumberFormatter(locale.value))
</script>

<template>
	<DataTableFrame>
		<table class="w-full min-w-[25rem] table-fixed text-left text-sm">
			<colgroup>
				<col class="w-10" />
				<col :class="DETAIL_TABLE_WIDTHS.rank" />
				<col />
				<col class="w-28" />
				<col :class="DETAIL_TABLE_WIDTHS.time" />
			</colgroup>
			<thead class="bg-muted/70 text-muted-foreground">
				<tr>
					<th scope="col">
						<span class="sr-only">{{ t('adventure.leaderboard.levelTimes') }}</span>
					</th>
					<th scope="col" class="px-4 py-3">{{ t('adventure.leaderboard.rank') }}</th>
					<th scope="col" class="px-4 py-3">{{ t('adventure.leaderboard.player') }}</th>
					<th scope="col" class="px-4 py-3 text-right">
						{{ t('adventure.leaderboard.completed') }}
					</th>
					<th scope="col" class="px-4 py-3 text-right">
						{{ t('adventure.leaderboard.totalTime') }}
					</th>
				</tr>
			</thead>
			<DataTableSkeletonRows
				v-if="pending"
				:cells="[
					{ width: 'size-4', class: 'pl-2 pr-0' },
					{ width: 'w-8' },
					{ width: 'w-24' },
					{ width: 'ml-auto w-14' },
					{ width: 'ml-auto w-16' },
				]"
			/>
			<tbody v-else>
				<template v-for="entry in entries" :key="entry.userId">
					<DataTableRow
						:viewer="entry.userId === viewerId"
						:pinned="entry.pinned"
						:data-adventure-player="entry.userId"
					>
						<td class="pl-2">
							<UButton
								color="neutral"
								variant="ghost"
								size="sm"
								:aria-expanded="expandedUserIds.has(entry.userId)"
								:aria-controls="`adventure-player-${entry.userId}-levels`"
								:aria-label="
									t(
										expandedUserIds.has(entry.userId)
											? 'adventure.leaderboard.hideLevels'
											: 'adventure.leaderboard.showLevels',
										{ player: entry.user?.steamName ?? entry.user?.steamId },
									)
								"
								@click="$emit('toggle', entry.userId)"
								><TablerIcon
									name="chevron-right"
									class="size-4"
									:class="
										expandedUserIds.has(entry.userId) ? 'rotate-90' : undefined
									"
							/></UButton>
						</td>
						<td class="px-4 py-3 font-bold tabular-nums">
							#{{ number.format(entry.rank ?? 0) }}
						</td>
						<td class="p-0">
							<DataTableCellLink
								:to="entry.user ? `/user/${entry.user.steamId}` : undefined"
								focusable
								class="px-4 py-3 font-semibold hover:text-primary"
							>
								<span class="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
									<span class="min-w-0 truncate">{{
										entry.user?.steamName ?? entry.user?.steamId
									}}</span>
									<SupporterBadge
										:supporter="supporters?.[entry.userId]"
										class="ml-0"
									/>
									<UBadge
										v-if="entry.userId === viewerId"
										class="shrink-0"
										size="sm"
										variant="soft"
										>{{ t('adventure.leaderboard.you') }}</UBadge
									>
								</span>
							</DataTableCellLink>
						</td>
						<td class="px-2 py-3 text-right tabular-nums">
							<span class="flex items-center justify-end gap-3 whitespace-nowrap">
								<UBadge
									v-if="entry.remainingLevels"
									color="neutral"
									variant="subtle"
									size="lg"
									class="h-5 min-w-6 justify-center px-1.5 py-0 leading-none font-bold"
									:title="t('adventure.leaderboard.remaining')"
									>{{ number.format(entry.remainingLevels) }}</UBadge
								>
								<span :class="{ 'font-semibold text-success': entry.isComplete }"
									>{{ entry.completedLevels }}/{{ entry.totalLevels }}</span
								>
							</span>
						</td>
						<td class="px-2 py-3 text-right tabular-nums">
							<span
								class="flex items-center justify-end gap-1 whitespace-nowrap font-semibold"
								:class="{ 'text-muted-foreground': !entry.isComplete }"
								:title="
									entry.isComplete
										? undefined
										: t('adventure.leaderboard.partial')
								"
								><TablerIcon
									v-if="!entry.isComplete"
									name="loader-3"
									class="size-3 shrink-0"
								/>{{ formatAdventureTime(entry.totalTimeMs) }}</span
							>
						</td>
					</DataTableRow>
					<tr
						v-if="expandedUserIds.has(entry.userId)"
						:id="`adventure-player-${entry.userId}-levels`"
						class="border-t border-border bg-muted/20"
					>
						<td colspan="5">
							<AdventurePlayerLevels
								:key="`${series ?? 'all'}:${entry.userId}`"
								:series="series"
								:player-id="entry.userId"
							/>
						</td>
					</tr>
				</template>
			</tbody>
		</table>
	</DataTableFrame>
</template>
