<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
	<section class="space-y-3">
		<h2 class="text-xl font-black text-highlighted">{{ title }}</h2>
		<div class="grid gap-2 sm:grid-cols-3 sm:gap-3"><slot /></div>
	</section>
</template>
