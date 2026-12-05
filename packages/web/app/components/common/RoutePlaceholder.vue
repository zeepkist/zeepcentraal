<template>
	<ShowcasePage>
		<ShowcaseHeader hide-media>
			<div class="max-w-2xl">
				<span class="grid size-12 place-items-center rounded-xl bg-primary/15 text-primary">
					<TablerIcon :name="icon" class="size-6" />
				</span>
				<ShowcaseTitle :title="title" class="mt-4" />
				<p class="mt-3 text-sm text-muted-foreground">{{ description }}</p>
			</div>
			<template #actions>
				<UButton :to="backTo" color="primary" variant="soft">
					<TablerIcon name="chevron-left" class="size-4" />
					{{ backLabel }}
				</UButton>
			</template>
		</ShowcaseHeader>
	</ShowcasePage>
</template>

<script setup lang="ts">
import type { TablerIconName } from '~/utils/icons'

defineProps<{
	title: string
	description: string
	backTo: string
	backLabel: string
	icon: TablerIconName
}>()
</script>
