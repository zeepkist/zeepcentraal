<script setup lang="ts">
withDefaults(
	defineProps<{ columns?: 2 | 3 | 4; count?: number; containerResponsive?: boolean }>(),
	{
		columns: 3,
		count: 6,
	},
)
</script>

<template>
	<LevelGrid
		:levels="[]"
		:columns="columns"
		:container-responsive="containerResponsive"
		:pending-count="count"
		transition-scope=""
	/>
</template>
