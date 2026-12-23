<script setup lang="ts">
withDefaults(
	defineProps<{
		facts?: number
		factColumns?: 2 | 3 | 'responsive'
		actions?: number
		context?: boolean
		description?: boolean
		hideMedia?: boolean
	}>(),
	{ facts: 2, actions: 0 },
)
</script>

<template>
	<ShowcaseHeader :hide-media="hideMedia" :fact-columns="factColumns" aria-hidden="true">
		<template v-if="!hideMedia" #media
			><USkeleton class="absolute inset-0 rounded-none"
		/></template>
		<USkeleton v-if="context" class="mb-2 h-5 w-24" />
		<USkeleton class="h-9 w-4/5 sm:h-12 xl:h-15" />
		<USkeleton v-if="description" class="mt-2 h-5 w-3/5" />
		<template v-if="facts" #facts>
			<div v-for="index in facts" :key="index">
				<USkeleton class="h-4 w-16 max-w-full" />
				<USkeleton class="mt-1 h-6 w-20 max-w-full" />
			</div>
		</template>
		<template v-if="actions" #actions>
			<div class="flex flex-wrap gap-2">
				<USkeleton v-for="index in actions" :key="index" class="h-8 w-24" />
			</div>
		</template>
	</ShowcaseHeader>
</template>
