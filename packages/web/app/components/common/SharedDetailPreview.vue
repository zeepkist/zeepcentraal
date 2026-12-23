<script setup lang="ts">
import type {
	SharedViewTransitionEntity,
	SharedViewTransitionPreview,
} from '~/utils/sharedViewTransition'

const props = defineProps<{
	entity: SharedViewTransitionEntity
	entityId: string | number
	preview: SharedViewTransitionPreview
}>()

const transition = useSharedViewTransition()
const isRecord = computed(() => props.entity === 'record')
const factCount = computed(() =>
	isRecord.value ? 5 : props.entity === 'level' || props.entity === 'mod' ? 6 : 2,
)
const titleStyle = computed(() => transition.targetStyle(props.entity, props.entityId, 'title'))
const mediaStyle = computed(() => transition.targetStyle(props.entity, props.entityId, 'media'))
const metricStyle = computed(() => transition.targetStyle(props.entity, props.entityId, 'metric'))
</script>

<template>
	<ShowcaseHeader
		:fact-columns="isRecord ? 'responsive' : entity === 'level' ? 3 : 2"
		aria-busy="true"
	>
		<template #media>
			<ShowcaseMedia
				:image-url="preview.mediaUrl"
				:image-alt="preview.mediaAlt"
				priority
				:style="mediaStyle"
				data-shared-transition-target="media"
			/>
		</template>
		<p v-if="preview.subtitle" class="mb-2 text-sm font-bold text-muted-foreground">
			{{ preview.subtitle }}
		</p>
		<template v-if="isRecord">
			<USkeleton class="mb-2 h-5 w-24" />
			<ShowcaseTitle
				v-if="preview.metric"
				:title="preview.metric"
				class="tabular-nums"
				:style="metricStyle"
				data-shared-transition-target="metric"
			/>
			<USkeleton v-else class="h-9 w-36 sm:h-12 xl:h-15" />
			<p
				class="mt-2 text-sm font-semibold text-muted-foreground"
				:style="titleStyle"
				data-shared-transition-target="title"
			>
				{{ preview.title }}
			</p>
		</template>
		<ShowcaseTitle
			v-else
			:title="preview.title"
			:fit="entity === 'level'"
			:style="titleStyle"
			data-shared-transition-target="title"
		/>
		<template #facts>
			<div v-for="index in factCount" :key="index" aria-hidden="true">
				<USkeleton class="h-4 w-16 max-w-full" />
				<USkeleton class="mt-1 h-6 w-20 max-w-full" />
			</div>
		</template>
		<template v-if="isRecord" #actions><USkeleton class="h-8 w-32" /></template>
	</ShowcaseHeader>
</template>
