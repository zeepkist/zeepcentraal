<template>
	<div
		class="mb-4 flex justify-between"
		:class="singleRow ? 'items-center gap-2' : 'flex-wrap items-end gap-3'"
	>
		<div :class="singleRow ? 'min-w-0 wrap-anywhere' : undefined">
			<h2
				:id="id"
				class="font-bold"
				:class="singleRow ? 'text-lg leading-8 min-[400px]:text-2xl' : 'text-2xl'"
			>
				{{ title }}
			</h2>
			<p v-if="description" class="mt-1 text-muted-foreground">{{ description }}</p>
		</div>
		<slot />
	</div>
</template>

<script setup lang="ts">
defineProps<{ id?: string; title: string; description?: string; singleRow?: boolean }>()
</script>
