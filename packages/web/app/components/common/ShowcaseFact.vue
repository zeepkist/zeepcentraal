<script setup lang="ts">
defineProps<{ label: string; compact?: boolean }>()
</script>

<template>
	<div class="min-w-0">
		<dt class="text-xs text-muted-foreground" :class="compact ? 'font-semibold' : 'font-bold'">
			{{ label }}
		</dt>
		<dd class="mt-1 font-black tabular-nums" :class="{ 'text-sm': compact }"><slot /></dd>
	</div>
</template>
