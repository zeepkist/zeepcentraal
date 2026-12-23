<template>
	<NuxtLink
		:to="to"
		class="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition motion-hover motion-feedback hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 motion-safe:hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		@click.capture="beginTransition"
	>
		<div
			class="relative isolate overflow-hidden bg-muted"
			:class="compactMedia ? 'h-20 sm:h-24' : 'aspect-video'"
			:style="sourceStyle('media')"
			data-shared-transition-source="media"
		>
			<ShowcaseMedia
				:image-url="imageSrc"
				:image-alt="imageAlt"
				sizes="100vw sm:50vw lg:33vw"
				lazy
			/>
		</div>
		<div class="flex flex-1 items-center justify-between gap-3 p-3">
			<div class="min-w-0 flex-1">
				<slot name="eyebrow" />
				<div :style="sourceStyle('title')" data-shared-transition-source="title">
					<slot name="title" />
				</div>
				<div v-if="$slots.meta" class="mt-1 text-sm text-muted-foreground">
					<slot name="meta" />
				</div>
				<div v-if="$slots.footer" class="mt-1 text-sm"><slot name="footer" /></div>
			</div>
			<TablerIcon name="chevron-right" class="size-4 shrink-0 text-muted-foreground" />
		</div>
	</NuxtLink>
</template>

<script setup lang="ts">
import type {
	SharedViewTransitionEntity,
	SharedViewTransitionPart,
	SharedViewTransitionPreview,
} from '~/utils/sharedViewTransition'

const props = defineProps<{
	to: string
	compactMedia?: boolean
	imageSrc?: string | null
	imageAlt?: string
	sharedTransition?: {
		entity: Extract<SharedViewTransitionEntity, 'zsl-season' | 'zsl-round' | 'zsl-level'>
		entityId: string | number
		scope: string
		preview: SharedViewTransitionPreview
	}
}>()

const transition = useSharedViewTransition()

function sourceStyle(part: SharedViewTransitionPart) {
	const value = props.sharedTransition
	return value
		? transition.sourceStyle(value.scope, value.entity, value.entityId, part)
		: undefined
}

function beginTransition(event: MouseEvent) {
	const value = props.sharedTransition
	if (!value) return
	transition.begin({
		event,
		entity: value.entity,
		entityId: value.entityId,
		scope: value.scope,
		targetRoute: props.to,
		preview: value.preview,
	})
}
</script>
