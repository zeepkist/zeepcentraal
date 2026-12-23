<script setup lang="ts">
defineProps<{ label: string; variant: 'submission' | 'results' | 'ballot' | 'levels' }>()
</script>

<template>
	<div role="status" :aria-label="label">
		<div
			v-if="variant === 'submission'"
			class="grid items-start gap-6 xl:grid-cols-2"
			aria-hidden="true"
		>
			<div class="grid gap-6">
				<UCard
					><USkeleton class="mb-4 h-6 w-40" /><USkeleton
						class="mb-3 h-9 w-full" /><USkeleton class="h-9 w-28"
				/></UCard>
				<UCard><USkeleton class="mb-4 h-6 w-36" /><USkeleton class="h-4 w-full" /></UCard>
			</div>
			<UCard>
				<template #header><USkeleton class="h-6 w-36" /></template>
				<div v-for="index in 3" :key="index" class="space-y-2 py-3">
					<USkeleton class="h-4 w-28" /><USkeleton class="h-4 w-full" /><USkeleton
						class="h-4 w-4/5"
					/>
				</div>
			</UCard>
		</div>
		<div v-else class="space-y-6" aria-hidden="true">
			<div v-if="variant === 'results' || variant === 'ballot'" class="flex flex-wrap gap-2">
				<USkeleton v-for="index in 3" :key="index" class="h-8 w-24" />
			</div>
			<template v-if="variant === 'results'">
				<div class="flex justify-between gap-3">
					<USkeleton class="h-6 w-40" /><USkeleton class="h-5 w-32" />
				</div>
				<UCard :ui="{ body: 'p-0 sm:p-0' }">
					<div class="space-y-3 p-4 sm:p-6">
						<div
							v-for="(width, index) in [
								'w-11/12',
								'w-3/4',
								'w-2/3',
								'w-1/2',
								'w-1/3',
							]"
							:key="width"
							class="grid grid-cols-[minmax(0,1fr)_minmax(0,3fr)] gap-3"
						>
							<USkeleton
								class="ml-auto h-5"
								:class="index % 2 ? 'w-4/5' : 'w-full'"
							/>
							<USkeleton class="h-5" :class="width" />
						</div>
					</div>
					<div
						class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] gap-3 border-t border-border p-4 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]"
					>
						<div
							v-for="index in 5"
							:key="index"
							class="overflow-hidden rounded-xl border border-border"
						>
							<USkeleton class="aspect-[2.15] rounded-none" />
							<div class="flex items-center justify-between gap-2 p-3">
								<USkeleton class="h-5 w-24" /><USkeleton class="h-7 w-8" />
							</div>
						</div>
					</div>
				</UCard>
			</template>
			<template v-else>
				<USkeleton class="h-6 w-44" />
				<LevelGridSkeleton />
			</template>
		</div>
	</div>
</template>
