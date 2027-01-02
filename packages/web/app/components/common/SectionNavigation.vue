<script setup lang="ts">
defineProps<{
	label: string
	links?: Array<{ label: string; to: string; active: boolean }>
}>()

const listClass = 'flex min-w-0 gap-1 self-stretch sm:gap-7'
// Each hit area covers its half of the gap between options.
const itemClass =
	"relative flex items-center justify-center border-b-2 border-transparent px-0.5 py-2.5 text-center text-xs leading-tight font-bold text-muted-foreground hover:text-highlighted sm:px-0 sm:text-base before:absolute before:-inset-x-0.5 before:top-0 before:-bottom-0.5 before:content-[''] first:before:start-0 last:before:end-0 sm:before:-inset-x-3.5"
</script>

<template>
	<nav v-if="links" :aria-label="label" :class="listClass">
		<NuxtLink
			v-for="link in links"
			:key="link.to"
			:to="link.to"
			:aria-current="link.active ? 'page' : undefined"
			:class="itemClass"
			class="aria-[current=page]:border-primary aria-[current=page]:text-highlighted"
		>
			<span :data-tab-label="link.label">{{ link.label }}</span>
		</NuxtLink>
	</nav>
	<slot v-else :list-class="listClass" :item-class="itemClass" />
</template>
