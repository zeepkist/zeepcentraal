<template>
	<div
		class="overflow-hidden rounded-2xl border border-border bg-linear-to-br from-card to-primary/5"
	>
		<slot name="header" />
		<slot v-if="hasData" />
		<div
			v-else
			class="grid min-h-40 place-items-center px-6 text-sm text-muted-foreground"
			:class="{ 'text-center': centerEmpty }"
		>
			{{ emptyLabel }}
		</div>
	</div>
</template>

<script setup lang="ts">
defineProps<{ hasData: boolean; emptyLabel: string; centerEmpty?: boolean }>()
</script>
