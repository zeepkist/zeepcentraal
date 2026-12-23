<script setup lang="ts">
import { adventureRecordMilliseconds, formatAdventureTime } from '~/utils/adventureLeaderboard'

defineProps<{ series?: string }>()
const { t, locale } = useAppI18n()
const adventure = useAdventureContext()
const number = computed(() => new Intl.NumberFormat(locale.value))
</script>

<template>
	<section class="min-w-0 space-y-4">
		<h2 class="text-2xl font-bold">
			{{
				series
					? t('adventure.leaderboard.courseIndex')
					: t('adventure.leaderboard.seriesDirectory')
			}}
		</h2>
		<DataState
			:pending="Boolean(series && adventure.selectedPending.value)"
			:error="series ? adventure.selectedError.value?.message : undefined"
			:empty="Boolean(series && !adventure.levels.value.length)"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('common.empty')"
		>
			<template #pending>
				<ul class="grid gap-2" aria-hidden="true">
					<li
						v-for="index in 6"
						:key="index"
						class="flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5"
					>
						<USkeleton class="aspect-video w-14 shrink-0 rounded-md xl:w-20" />
						<div class="min-w-0 flex-1 space-y-1">
							<USkeleton class="h-5 w-20 max-w-full" /><USkeleton
								class="h-4 w-16 max-w-full"
							/>
						</div>
						<USkeleton class="h-10 w-24 rounded-lg" />
					</li>
				</ul>
			</template>
			<ul
				class="grid gap-2"
				:aria-label="
					series
						? t('adventure.leaderboard.courseIndex')
						: t('adventure.leaderboard.seriesDirectory')
				"
			>
				<template v-if="series">
					<li v-for="level in adventure.levels.value" :key="level.id">
						<NuxtLink
							:to="`/level/${level.xxHash}`"
							class="group flex items-center gap-2.5 overflow-hidden rounded-xl border border-border bg-card p-2.5 hover:border-primary"
						>
							<span
								class="grid aspect-video w-14 shrink-0 place-items-center overflow-hidden rounded-md bg-muted xl:w-20"
							>
								<NuxtImg
									v-if="level.imageUrl"
									:src="level.imageUrl"
									alt=""
									width="160"
									height="90"
									class="size-full object-cover"
									loading="lazy"
								/>
								<TablerIcon
									v-else
									name="photo-off"
									class="size-5 text-muted-foreground"
								/>
							</span>
							<span
								class="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
							>
								<span class="min-w-0">
									<span
										class="block truncate text-base font-bold group-hover:text-primary"
										:title="level.name"
										>{{ level.name }}</span
									>
									<span
										v-if="level.authorName"
										class="block truncate text-xs text-muted-foreground"
										>{{ t('levels.card.by') }} {{ level.authorName }}</span
									>
								</span>
								<span
									v-if="level.worldRecordTime != null"
									class="flex min-w-0 items-center gap-2 rounded-lg bg-muted/55 px-2 py-1.5 text-right ring-1 ring-inset ring-border/70"
								>
									<span class="min-w-0">
										<span
											class="flex items-baseline justify-end gap-1.5 text-sm leading-none whitespace-nowrap"
										>
											<abbr
												:title="t('adventure.leaderboard.worldRecord')"
												class="font-bold text-primary no-underline"
												>WR</abbr
											>
											<strong
												class="font-black text-highlighted tabular-nums"
												>{{
													formatAdventureTime(
														adventureRecordMilliseconds(
															level.worldRecordTime,
														),
													)
												}}</strong
											>
										</span>
										<span
											class="mt-1 block truncate text-sm leading-none text-muted-foreground [contain:inline-size]"
											:title="level.worldRecordAuthorName ?? undefined"
											>{{
												level.worldRecordAuthorName ??
												t('common.unknownPlayer')
											}}</span
										>
									</span>
									<MedalBadge
										v-if="level.worldRecordMedal != null"
										:tier="level.worldRecordMedal"
										compact
									/>
								</span>
								<span
									v-else
									class="px-2 text-right text-xs text-muted-foreground"
									>{{ t('adventure.leaderboard.noWorldRecord') }}</span
								>
							</span>
						</NuxtLink>
					</li>
				</template>
				<template v-else>
					<li v-for="item in adventure.tabs.value" :key="item.slug">
						<NuxtLink
							:to="`/adventure/${item.slug}`"
							class="group flex items-center gap-3 rounded-xl border border-border bg-card p-2.5 hover:border-primary"
						>
							<span
								class="grid aspect-video w-20 shrink-0 place-items-center overflow-hidden rounded-md bg-muted"
							>
								<NuxtImg
									v-if="adventure.covers.value.get(item.slug)"
									:src="adventure.covers.value.get(item.slug)"
									alt=""
									width="160"
									height="90"
									class="size-full object-cover"
									loading="lazy"
								/>
								<TablerIcon
									v-else
									name="photo-off"
									class="size-5 text-muted-foreground"
								/>
							</span>
							<span class="flex min-w-0 flex-1 items-center justify-between gap-2"
								><strong class="text-base group-hover:text-primary">{{
									t('adventure.series', { series: item.key })
								}}</strong
								><span
									v-if="item.count != null"
									class="text-sm text-muted-foreground"
									>{{
										t(item.count === 1 ? 'common.oneLevel' : 'levels.results', {
											count: number.format(item.count),
										})
									}}</span
								></span
							>
						</NuxtLink>
					</li>
				</template>
			</ul>
		</DataState>
	</section>
</template>
