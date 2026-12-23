<script setup lang="ts">
const session = useSessionStore()
</script>

<template>
	<LevelCardFrame aria-hidden="true">
		<template #media>
			<USkeleton class="absolute inset-0 rounded-none" />
			<USkeleton class="absolute right-2 bottom-2 h-5 w-16 rounded-md" />
		</template>
		<div>
			<USkeleton class="my-0.5 h-5 w-3/4" />
			<USkeleton class="my-0.5 h-4 w-1/2" />
		</div>
		<LevelCardStats :metrics="[]" pending />
		<div
			class="mt-auto flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/10 p-2"
		>
			<USkeleton class="size-6 shrink-0 rounded-full" />
			<div class="min-w-0 flex-1 space-y-1">
				<USkeleton class="h-3 w-20 max-w-full" />
				<USkeleton class="h-3 w-14 max-w-full" />
			</div>
			<USkeleton class="h-4 w-14 shrink-0" />
		</div>
		<template #actions>
			<USkeleton class="h-8 flex-1" />
			<USkeleton v-if="session.user" class="size-8" />
		</template>
	</LevelCardFrame>
</template>
