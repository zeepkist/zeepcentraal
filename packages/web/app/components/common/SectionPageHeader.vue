<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
	<header data-section-page-header>
		<PageTitle as="p" :title="title" />
		<div
			class="mt-3 flex min-h-13 min-w-0 items-stretch justify-between gap-1 sm:mt-4 sm:min-h-11 sm:gap-4"
		>
			<slot />
			<slot name="actions" />
		</div>
	</header>
</template>

<style>
/* Reserve the fallback font's label width while DINish loads. */
[data-section-page-header] [data-tab-label] {
	display: grid;
	text-align: center;
}

[data-section-page-header] [data-tab-label]::after {
	content: attr(data-tab-label);
	font-family: sans-serif;
	visibility: hidden;
	height: 0;
}
</style>
