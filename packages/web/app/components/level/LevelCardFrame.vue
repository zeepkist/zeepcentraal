<script setup lang="ts">
import type { CSSProperties } from 'vue'

defineProps<{ mediaStyle?: CSSProperties; sharedMedia?: boolean }>()
</script>

<template>
	<article
		class="relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card"
	>
		<div
			class="relative aspect-[2.15] overflow-hidden bg-muted"
			:style="mediaStyle"
			:data-shared-transition-source="sharedMedia ? 'media' : undefined"
		>
			<slot name="media" />
		</div>
		<div class="flex flex-1 flex-col gap-3 p-3"><slot /></div>
		<div v-if="$slots.actions" class="relative z-10 mx-3 mb-3 flex items-center gap-2">
			<slot name="actions" />
		</div>
	</article>
</template>
