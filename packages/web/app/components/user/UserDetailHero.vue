<template>
	<ShowcaseCard class="space-y-4 p-5 sm:p-7">
		<div class="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(17rem,1fr)] lg:items-center">
			<div class="min-w-0 space-y-4">
				<div v-if="user || preview">
					<ShowcaseTitle
						:title="user ? (user.steamName ?? user.steamId) : (preview?.title ?? '')"
						class="leading-tight"
						:style="transition.targetStyle('user', entityId, 'title')"
						data-shared-transition-target="title"
					>
						<SupporterBadge :supporter="supporter" class="ml-1" />
					</ShowcaseTitle>
					<p v-if="user" class="mt-2 text-sm text-muted-foreground">
						{{ labels.joined }}
						<NuxtTime
							:datetime="user.dateCreated"
							day="numeric"
							month="short"
							year="numeric"
						/>
					</p>
					<USkeleton v-else class="mt-2 h-5 w-36" />
				</div>
				<div v-else>
					<USkeleton class="h-9 w-56 max-w-full sm:h-12" />
					<USkeleton class="mt-2 h-5 w-36" />
				</div>
				<div v-if="user" class="flex flex-wrap gap-2">
					<UButton
						v-if="profileUrl"
						:to="profileUrl"
						target="_blank"
						rel="noopener"
						color="primary"
						icon="i-tabler-brand-steam"
						trailing-icon="i-tabler-external-link"
						>{{ labels.steamProfile }}</UButton
					>
					<UButton
						v-if="workshopUrl"
						:to="workshopUrl"
						target="_blank"
						rel="noopener"
						color="neutral"
						variant="soft"
						icon="i-tabler-tools"
						trailing-icon="i-tabler-external-link"
						>{{ labels.steamWorkshop }}</UButton
					>
				</div>
				<div v-else class="flex flex-wrap gap-2">
					<USkeleton class="h-9 w-32" />
					<USkeleton class="h-9 w-36" />
				</div>
			</div>
			<dl class="grid grid-cols-2 gap-3">
				<div class="col-span-2 rounded-xl border border-primary/30 bg-primary/10 p-4">
					<dt class="text-xs font-semibold text-primary">{{ labels.globalRank }}</dt>
					<dd
						class="mt-1 text-4xl font-black tabular-nums"
						:style="transition.targetStyle('user', entityId, 'metric')"
						data-shared-transition-target="metric"
					>
						<template v-if="rank">{{ rank }}</template>
						<USkeleton v-else class="h-10 w-20" />
					</dd>
				</div>
				<div>
					<dt class="text-xs font-semibold text-muted-foreground">
						{{ labels.rankedPoints }}
					</dt>
					<dd class="mt-1 text-xl font-black tabular-nums">
						<template v-if="user">{{ format(user.rankedPoints) }}</template
						><USkeleton v-else class="h-7 w-16" />
					</dd>
				</div>
				<div>
					<dt class="text-xs font-semibold text-muted-foreground">
						{{ labels.totalPoints }}
					</dt>
					<dd class="mt-1 text-xl font-black tabular-nums">
						<template v-if="user">{{ format(user.totalPoints) }}</template
						><USkeleton v-else class="h-7 w-16" />
					</dd>
				</div>
			</dl>
		</div>
		<dl class="grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
			<div v-for="metric in metrics" :key="metric.key" class="min-w-0">
				<dt class="text-xs font-semibold text-muted-foreground">{{ metric.label }}</dt>
				<dd class="mt-1 text-xl font-black tabular-nums">
					<USkeleton v-if="!user" class="h-7 w-12" /><NuxtLink
						v-else-if="metric.to"
						:to="metric.to"
						class="hover:text-primary"
						>{{ metric.value }}</NuxtLink
					><template v-else>{{ metric.value }}</template>
				</dd>
			</div>
		</dl>
	</ShowcaseCard>
</template>

<script setup lang="ts">
import type { StatisticMetric, UserProfileSummary } from '~/types/app'
import type { SharedViewTransitionPreview } from '~/utils/sharedViewTransition'
import type { SupporterStatus } from '~/utils/supporters'

const props = defineProps<{
	user?: UserProfileSummary
	steamId?: string
	preview?: SharedViewTransitionPreview | null
	metrics: StatisticMetric[]
	supporter?: SupporterStatus
	profileUrl?: string
	workshopUrl?: string
	labels: {
		joined: string
		globalRank: string
		rankedPoints: string
		totalPoints: string
		unranked: string
		steamProfile: string
		steamWorkshop: string
	}
}>()
const { locale } = useAppI18n()
const transition = useSharedViewTransition()
const number = computed(() => new Intl.NumberFormat(locale.value))
const entityId = computed(() => props.user?.steamId ?? props.steamId ?? '')
const rank = computed(() => {
	if (!props.user) return props.preview?.metric
	return props.user.rank && props.user.rank > 0
		? `#${number.value.format(props.user.rank)}`
		: props.labels.unranked
})
const format = (value: number) => number.value.format(value)
</script>
