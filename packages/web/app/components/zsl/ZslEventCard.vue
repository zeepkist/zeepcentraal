<script setup lang="ts">
defineProps<{
	to: string
	title: string
	heading: 'h2' | 'h3'
	context?: string
	imageUrl?: string | null
	startDate?: string
	endDate?: string
	countLabel?: string
	competitorsLabel?: string
	entity: 'zsl-season' | 'zsl-round'
	entityId: string | number
	transitionScope: string
}>()
</script>

<template>
	<ZslCard
		:to="to"
		:image-src="imageUrl"
		:shared-transition="{
			entity,
			entityId,
			scope: transitionScope,
			preview: { title, subtitle: context, mediaUrl: imageUrl },
		}"
		compact-media
	>
		<template v-if="context" #eyebrow>
			<p class="mb-0.5 text-xs font-bold text-primary">{{ context }}</p>
		</template>
		<template #title>
			<component
				:is="heading"
				class="line-clamp-2 text-lg leading-tight font-black text-highlighted"
				>{{ title }}</component
			>
		</template>
		<template v-if="startDate" #meta>
			<p class="flex items-center gap-1.5 text-xs tabular-nums">
				<TablerIcon name="calendar-event" class="size-4 shrink-0" />
				<span>
					<NuxtTime :datetime="startDate" date-style="medium" />
					<template v-if="endDate">
						– <NuxtTime :datetime="endDate" date-style="medium"
					/></template>
				</span>
			</p>
		</template>
		<template v-if="countLabel || competitorsLabel" #footer>
			<div
				class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2 text-xs font-semibold tabular-nums"
			>
				<span v-if="countLabel" class="text-muted-foreground">{{ countLabel }}</span>
				<span v-if="competitorsLabel" class="text-primary">{{ competitorsLabel }}</span>
			</div>
		</template>
	</ZslCard>
</template>
