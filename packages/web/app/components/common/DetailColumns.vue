<script setup lang="ts">
defineProps<{
	contentFirst?: boolean
	stickySidebar?: boolean
	hideSidebar?: boolean
	explorer?: boolean
}>()
</script>

<template>
	<div
		class="grid items-start gap-6"
		:class="
			!hideSidebar &&
			(explorer
				? 'lg:grid-cols-[18rem_minmax(0,1fr)]'
				: 'lg:grid-cols-[minmax(17rem,1fr)_minmax(0,2.5fr)]')
		"
	>
		<aside
			v-if="!hideSidebar && !contentFirst"
			class="min-w-0 space-y-4"
			:class="stickySidebar && 'lg:sticky lg:top-22'"
		>
			<slot name="sidebar" />
		</aside>
		<div class="min-w-0 space-y-4" :class="!hideSidebar && 'lg:col-start-2 lg:row-start-1'">
			<slot />
		</div>
		<aside
			v-if="!hideSidebar && contentFirst"
			class="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1"
			:class="stickySidebar && 'lg:sticky lg:top-22'"
		>
			<slot name="sidebar" />
		</aside>
	</div>
</template>
