<template>
	<tr
		class="group transition-colors hover:bg-primary/8"
		:class="[
			compact
				? pinned
					? 'shadow-[inset_0_2px_0_var(--ui-primary)]'
					: 'shadow-[inset_0_1px_0_var(--ui-border)]'
				: 'border-t border-border',
			viewer ? 'bg-primary/10 text-highlighted' : 'bg-card/60',
			!compact && (pinned ? 'border-t-2 border-primary/40' : ''),
			interactive ? 'cursor-pointer' : '',
			{ 'record-history-highlight': highlighted },
		]"
	>
		<slot />
	</tr>
</template>

<script setup lang="ts">
defineProps<{
	viewer?: boolean
	pinned?: boolean
	interactive?: boolean
	highlighted?: boolean
	compact?: boolean
}>()
</script>
