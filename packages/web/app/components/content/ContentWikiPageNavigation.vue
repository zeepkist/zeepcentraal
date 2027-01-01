<template>
	<nav
		:aria-label="navigationLabel"
		class="not-prose mt-8 grid gap-4 border-t border-border pt-6 md:grid-cols-2"
	>
		<NuxtLink
			v-if="previous"
			:to="previous.path"
			class="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		>
			<ShowcaseCard
				class="flex h-full min-h-28 flex-col justify-between p-4 transition motion-hover motion-feedback group-hover:border-primary/50 motion-safe:group-hover:-translate-y-1 sm:p-5"
			>
				<span
					class="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground"
				>
					<TablerIcon name="arrow-left" class="size-4" />
					{{ previousLabel }}
				</span>
				<span class="mt-3 flex items-start gap-3">
					<span
						class="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20"
					>
						<TablerIcon :name="previous.icon" class="size-5" />
					</span>
					<span class="min-w-0">
						<span
							class="block font-bold text-highlighted transition group-hover:text-primary"
						>
							{{ previous.title }}
						</span>
						<span class="mt-1 block text-sm leading-5 text-muted-foreground">
							{{ previous.description }}
						</span>
					</span>
				</span>
			</ShowcaseCard>
		</NuxtLink>
		<div v-else aria-hidden="true" />

		<NuxtLink
			v-if="next"
			:to="next.path"
			class="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		>
			<ShowcaseCard
				class="flex h-full min-h-28 flex-col justify-between p-4 text-right transition motion-hover motion-feedback group-hover:border-primary/50 motion-safe:group-hover:-translate-y-1 sm:p-5"
			>
				<span
					class="flex items-center justify-end gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground"
				>
					{{ nextLabel }}
					<TablerIcon name="arrow-right" class="size-4" />
				</span>
				<span class="mt-3 flex items-start justify-end gap-3">
					<span class="min-w-0">
						<span
							class="block font-bold text-highlighted transition group-hover:text-primary"
						>
							{{ next.title }}
						</span>
						<span class="mt-1 block text-sm leading-5 text-muted-foreground">
							{{ next.description }}
						</span>
					</span>
					<span
						class="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20"
					>
						<TablerIcon :name="next.icon" class="size-5" />
					</span>
				</span>
			</ShowcaseCard>
		</NuxtLink>
		<div v-else aria-hidden="true" />
	</nav>
</template>

<script setup lang="ts">
import type { OrderedWikiPage } from '~/utils/orderedWikiPages'

defineProps<{
	previous?: OrderedWikiPage | null
	next?: OrderedWikiPage | null
}>()

const { t } = useAppI18n()
const previousLabel = t('common.previous')
const nextLabel = t('common.next')
const navigationLabel = t('common.pageNavigation')
</script>
