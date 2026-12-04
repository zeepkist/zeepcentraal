<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
	<h1 class="wrap-anywhere text-4xl font-black leading-[0.98] tracking-tight sm:text-5xl xl:text-6xl">{{ title }}<slot /></h1>
</template>
