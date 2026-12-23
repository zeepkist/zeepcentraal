<script setup lang="ts">
withDefaults(
	defineProps<{
		cells: { width: string; class?: string }[]
		rows?: number
		cellClass?: string
	}>(),
	{ rows: 6, cellClass: 'px-4 py-3' },
)
</script>

<template>
	<tbody aria-hidden="true">
		<DataTableRow v-for="row in rows" :key="row">
			<td v-for="(cell, index) in cells" :key="index" :class="[cellClass, cell.class]">
				<USkeleton class="h-5 max-w-full" :class="cell.width" />
			</td>
		</DataTableRow>
	</tbody>
</template>
