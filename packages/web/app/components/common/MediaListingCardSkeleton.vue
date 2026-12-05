<script setup lang="ts">
defineProps<{ variant: 'workshop' | 'mod' }>()
</script>

<template>
	<article class="h-full rounded-xl border border-border bg-linear-to-br from-card to-primary/5 p-4" aria-hidden="true">
		<USkeleton class="aspect-video w-full rounded-lg" />
		<div class="mt-4 flex justify-between gap-3">
			<div class="w-3/4 space-y-1"><USkeleton class="h-6 w-full" /><USkeleton class="h-5 w-28 max-w-full" /></div>
			<USkeleton :class="variant === 'mod' ? 'size-8 rounded-full' : 'size-5'" />
		</div>
		<template v-if="variant === 'mod'">
			<div class="mt-3 flex gap-2"><USkeleton class="h-6 w-14" /><USkeleton class="h-6 w-16" /></div>
			<div class="mt-4 grid grid-cols-4 gap-2">
				<div v-for="index in 4" :key="index" class="space-y-1"><USkeleton class="h-4 w-11 max-w-full" /><USkeleton class="h-5 w-9 max-w-full" /></div>
			</div>
			<USkeleton class="mt-4 h-4 w-28" />
		</template>
		<div v-else class="mt-4 space-y-2">
			<div v-for="index in 3" :key="index" class="flex justify-between gap-3"><USkeleton class="h-5 w-16" /><USkeleton class="h-5 w-24" /></div>
		</div>
	</article>
</template>
