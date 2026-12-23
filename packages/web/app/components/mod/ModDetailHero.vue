<template>
	<ShowcaseHeader>
		<template #media>
			<ShowcaseMedia
				:image-url="mod.imageUrl"
				:image-alt="mod.name"
				priority
				:style="transition.targetStyle('mod', mod.slug, 'media')"
				data-shared-transition-target="media"
			/>
		</template>
		<div v-if="mod.tags.length" class="mb-2 flex flex-wrap gap-2">
			<UBadge v-for="tag in mod.tags" :key="tag" color="primary" variant="subtle">{{
				tag
			}}</UBadge>
		</div>
		<ShowcaseTitle :title="mod.name" />
		<p class="mt-2 text-sm text-muted-foreground">
			<NuxtLink
				v-if="mod.authorUrl"
				:to="mod.authorUrl"
				external
				target="_blank"
				rel="noopener noreferrer"
				class="font-medium text-primary hover:underline"
				>{{ byLabel }}</NuxtLink
			>
			<template v-else>{{ byLabel }}</template>
		</p>
		<p v-if="mod.summary" class="mt-2 text-sm text-muted-foreground">{{ mod.summary }}</p>
		<template #facts>
			<ShowcaseFact v-for="metric in metrics" :key="metric.label" :label="metric.label">{{
				metric.value
			}}</ShowcaseFact>
			<ShowcaseFact :label="labels.published"
				><NuxtTime :datetime="mod.dateLive" date-style="medium"
			/></ShowcaseFact>
			<ShowcaseFact :label="labels.updated"
				><NuxtTime :datetime="mod.dateUpdated" date-style="medium"
			/></ShowcaseFact>
		</template>
		<template #actions>
			<UButton
				:to="mod.profileUrl"
				target="_blank"
				rel="noopener noreferrer"
				color="primary"
				icon="i-tabler-external-link"
				>{{ labels.openModio }}</UButton
			>
		</template>
	</ShowcaseHeader>
</template>

<script setup lang="ts">
import type { ModDetail } from '~/types/mod'
import { getNumberFormatter } from '~/utils/intlFormatters'

const props = defineProps<{
	mod: ModDetail
	byLabel: string
	labels: {
		version: string
		size: string
		downloads: string
		subscribers: string
		published: string
		updated: string
		openModio: string
		unavailable: string
	}
}>()

const { locale } = useAppI18n()
const transition = useSharedViewTransition()
const numberFormat = computed(() => getNumberFormatter(locale.value))
const sizeFormat = computed(() => getNumberFormatter(locale.value, 'megabyte-one-decimal'))
const metrics = computed(() => [
	{ label: props.labels.version, value: props.mod.version ?? props.labels.unavailable },
	{
		label: props.labels.size,
		value:
			props.mod.fileSize == null
				? props.labels.unavailable
				: sizeFormat.value.format(props.mod.fileSize / 1_000_000),
	},
	{ label: props.labels.downloads, value: numberFormat.value.format(props.mod.downloads) },
	{ label: props.labels.subscribers, value: numberFormat.value.format(props.mod.subscribers) },
])
</script>
