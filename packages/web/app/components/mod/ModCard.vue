<template>
	<LevelCardFrame
		class="transition-colors motion-hover motion-feedback hover:border-primary/50"
		:media-style="transition.sourceStyle(transitionScope, 'mod', mod.slug, 'media')"
		shared-media
	>
		<template #media>
			<ShowcaseMedia :image-url="mod.imageUrl" sizes="100vw sm:50vw xl:25vw" lazy />
			<UBadge
				v-if="essentialsTag"
				color="primary"
				variant="solid"
				class="absolute left-2 top-2"
				>{{ essentialsTag }}</UBadge
			>
			<MediaCardDate :date="mod.dateUpdated" :label="updatedLabel" />
		</template>
		<div class="flex items-start gap-2">
			<div class="min-w-0 flex-1">
				<h3 class="truncate font-bold" :title="mod.name">
					<NuxtLink
						:to="`/mod/${mod.slug}`"
						class="after:absolute after:inset-0 after:rounded-xl hover:text-primary focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
						@click.capture="beginTransition"
						>{{ mod.name }}</NuxtLink
					>
				</h3>
				<p class="truncate text-sm text-muted-foreground">{{ mod.authorName }}</p>
			</div>
			<UButton
				:to="mod.profileUrl"
				color="primary"
				variant="soft"
				icon="i-tabler-download"
				external
				target="_blank"
				rel="noopener noreferrer"
				class="relative z-10 shrink-0"
				:aria-label="`${openModioLabel}: ${mod.name}`"
			/>
		</div>
		<div class="flex min-h-6 flex-wrap gap-1.5">
			<UBadge v-for="tag in visibleTags" :key="tag" color="neutral" variant="subtle">{{
				tag
			}}</UBadge>
		</div>
		<LevelCardStats :metrics="metrics" />
	</LevelCardFrame>
</template>

<script setup lang="ts">
import type { ModSummary } from '~/types/mod'
import { getNumberFormatter } from '~/utils/intlFormatters'
import { getVisibleModTags, isEssentialsModTag } from '~/utils/modExplorer'

const props = defineProps<{
	mod: ModSummary
	versionLabel: string
	sizeLabel: string
	downloadsLabel: string
	ratingLabel: string
	updatedLabel: string
	openModioLabel: string
	unavailableLabel: string
	transitionScope: string
}>()

const { locale } = useAppI18n()
const transition = useSharedViewTransition()
const compactFormat = computed(() => getNumberFormatter(locale.value, 'compact-one-decimal'))
const percentFormat = computed(() => getNumberFormatter(locale.value, 'percent-integer'))
const sizeFormat = computed(() => getNumberFormatter(locale.value, 'megabyte-one-decimal'))
const visibleTags = computed(() => getVisibleModTags(props.mod.tags))
const essentialsTag = computed(() => props.mod.tags.find(isEssentialsModTag))

const metrics = computed(() => [
	{ label: props.versionLabel, value: props.mod.version ?? props.unavailableLabel },
	{
		label: props.sizeLabel,
		value:
			props.mod.fileSize == null
				? props.unavailableLabel
				: sizeFormat.value.format(props.mod.fileSize / 1_000_000),
	},
	{ label: props.downloadsLabel, value: compactFormat.value.format(props.mod.downloads) },
	{
		label: props.ratingLabel,
		value:
			props.mod.rating == null
				? props.unavailableLabel
				: percentFormat.value.format(props.mod.rating / 100),
	},
])

function beginTransition(event: MouseEvent) {
	transition.begin({
		event,
		entity: 'mod',
		entityId: props.mod.slug,
		scope: props.transitionScope,
		targetRoute: `/mod/${props.mod.slug}`,
		preview: {
			title: props.mod.name,
			subtitle: props.mod.authorName,
			mediaUrl: props.mod.imageUrl ?? null,
			mediaAlt: props.mod.name,
		},
	})
}
</script>
