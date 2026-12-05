<script setup lang="ts">
const props = defineProps<{ variant: 'mod' | 'record' }>()
const mod = computed(() => props.variant === 'mod')
</script>

<template>
	<section
		class="overflow-hidden border border-primary/20 bg-linear-to-br from-card via-card to-primary/10 p-5 sm:p-7"
		:class="mod ? 'rounded-2xl' : 'rounded-3xl lg:p-9'"
		aria-hidden="true"
	>
		<div
			class="grid lg:items-center"
			:class="mod ? 'gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]' : 'gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(20rem,0.8fr)]'"
		>
			<div class="min-w-0">
				<div class="flex gap-2"><USkeleton class="h-5 w-20" /><USkeleton class="h-5 w-16" /></div>
				<template v-if="mod">
					<USkeleton class="mt-4 h-9 w-3/4 sm:h-12" />
					<USkeleton class="mt-2 h-6 w-32" />
					<USkeleton class="mt-5 h-7 w-11/12" />
				</template>
				<template v-else>
					<USkeleton class="mt-5 h-5 w-24" />
					<USkeleton class="mt-1 h-12 w-52 sm:h-18 sm:w-64" />
				</template>
				<div class="mt-5 flex flex-wrap items-center gap-3">
					<USkeleton :class="mod ? 'h-9 w-32' : 'h-6 w-24'" />
					<USkeleton class="h-5 w-32" />
					<USkeleton class="h-5 w-24" />
				</div>
				<div class="mt-6 grid grid-cols-2 gap-3" :class="mod ? 'sm:grid-cols-4' : 'sm:grid-cols-5'">
					<div v-for="item in mod ? 4 : 5" :key="item" class="space-y-1 rounded-xl border border-border/70 bg-muted/45 p-3">
						<USkeleton class="h-4 w-12 max-w-full" />
						<USkeleton class="h-6 w-16 max-w-full" />
					</div>
				</div>
			</div>
			<USkeleton class="aspect-video w-full" :class="mod ? 'rounded-xl' : 'rounded-2xl'" />
		</div>
	</section>
</template>
