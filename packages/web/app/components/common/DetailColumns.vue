<script setup lang="ts">
defineProps<{ contentFirst?: boolean }>()
</script>

<template>
	<div class="grid items-start gap-6 lg:grid-cols-[minmax(17rem,1fr)_minmax(0,2.5fr)]">
		<aside v-if="!contentFirst" class="min-w-0 space-y-4"><slot name="sidebar" /></aside>
		<div class="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1">
			<slot />
		</div>
		<aside v-if="contentFirst" class="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1"><slot name="sidebar" /></aside>
	</div>
</template>
