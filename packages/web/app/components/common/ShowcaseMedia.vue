<script setup lang="ts">
defineProps<{ imageUrl?: string | null; imageAlt?: string; priority?: boolean }>()
</script>

<template>
	<div class="absolute inset-0 overflow-hidden bg-muted">
		<NuxtImg v-if="imageUrl" :src="imageUrl" :alt="imageAlt ?? ''" format="avif" width="1600" height="900" sizes="100vw lg:60vw" class="size-full object-cover" :loading="priority ? 'eager' : undefined" :preload="priority" :fetchpriority="priority ? 'high' : undefined" />
		<div v-else class="grid size-full place-items-center" aria-hidden="true">
			<TablerIcon name="photo-off" class="size-12 text-muted-foreground" />
		</div>
	</div>
</template>
