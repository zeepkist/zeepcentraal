<script setup lang="ts">
import type { SharedViewTransitionEntity } from '~/utils/sharedViewTransition'

const props = defineProps<{
	title: string
	context?: string
	description?: string
	imageUrl?: string | null
	factColumns?: 2 | 3 | 'responsive'
	sharedTransition?: { entity: SharedViewTransitionEntity; id: string | number }
}>()
const transition = useSharedViewTransition()

function targetStyle(part: 'media' | 'title') {
	const value = props.sharedTransition
	return value ? transition.targetStyle(value.entity, value.id, part) : undefined
}
</script>

<template>
	<ShowcaseHeader data-zsl-showcase :fact-columns="factColumns">
		<template #media>
			<ShowcaseMedia
				:image-url="imageUrl"
				priority
				:style="targetStyle('media')"
				data-shared-transition-target="media"
			/>
		</template>
		<p v-if="context" class="mb-2 text-sm font-bold text-muted-foreground">{{ context }}</p>
		<ShowcaseTitle
			:title="title"
			:style="targetStyle('title')"
			data-shared-transition-target="title"
		/>
		<p v-if="description" class="mt-2 text-sm text-muted-foreground">{{ description }}</p>
		<template v-if="$slots.facts" #facts><slot name="facts" /></template>
		<template v-if="$slots.actions" #actions>
			<div class="flex flex-wrap items-center gap-2"><slot name="actions" /></div>
		</template>
	</ShowcaseHeader>
</template>
