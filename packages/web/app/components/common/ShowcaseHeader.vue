<script setup lang="ts">
defineProps<{
	imageUrl?: string | null
	imageAlt?: string
	factColumns?: 2 | 3 | 'responsive'
	hideMedia?: boolean
}>()
</script>

<template>
	<ShowcaseCard>
		<div class="grid" :class="{ 'lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]': !hideMedia }">
			<div
				v-if="!hideMedia"
				class="relative aspect-[2.05] overflow-hidden bg-muted lg:aspect-auto lg:min-h-80"
			>
				<slot name="media">
					<ShowcaseMedia :image-url="imageUrl" :image-alt="imageAlt" />
				</slot>
			</div>
			<div class="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-7 lg:p-8">
				<div class="min-w-0"><slot /></div>
				<dl
					v-if="$slots.facts"
					class="grid border-y border-border py-3"
					:class="
						factColumns === 3
							? 'grid-cols-3 gap-2'
							: [
									'grid-cols-2 gap-4',
									factColumns === 'responsive' && 'sm:grid-cols-3',
								]
					"
				>
					<slot name="facts" />
				</dl>
				<div v-if="$slots.actions"><slot name="actions" /></div>
			</div>
		</div>
	</ShowcaseCard>
</template>
