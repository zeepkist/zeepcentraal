<template>
	<DetailColumns
		explorer
		sticky-sidebar
		:hide-sidebar="!(hasTableOfContents || breadcrumbs?.length)"
	>
		<template #sidebar>
			<SidebarPanel v-if="breadcrumbs?.length">
				<nav :aria-label="breadcrumbLabel" class="grid gap-1">
					<NuxtLink
						v-for="link in breadcrumbs"
						:key="link.to"
						:to="link.to"
						class="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-bold text-muted-foreground hover:bg-muted hover:text-primary"
					>
						<TablerIcon name="chevron-left" class="size-4 shrink-0" />
						{{ link.label }}
					</NuxtLink>
				</nav>
			</SidebarPanel>
			<SidebarPanel
				v-if="hasTableOfContents"
				class="lg:max-h-[calc(100dvh-10rem)] lg:overflow-y-auto"
			>
				<UContentToc
					:title="tableOfContentsTitle"
					:links="tocLinks"
					highlight
					highlight-color="primary"
					:default-open="false"
					class="w-full min-w-0"
					:ui="{
						root: '!static !mx-0 !max-h-none !min-w-0 !overflow-hidden !bg-transparent !px-0 !backdrop-blur-none',
						container: '!border-0 !p-0',
						content: 'min-w-0 max-w-full overflow-hidden',
						list: 'min-w-0 max-w-full',
						listWithChildren: 'min-w-0 max-w-full',
						link: 'min-w-0 max-w-full',
						linkText: 'break-words whitespace-normal',
					}"
				/>
			</SidebarPanel>
		</template>
		<component :is="framed ? ShowcaseCard : 'div'" :class="{ 'p-4 sm:p-7': framed }">
			<slot name="header" />
			<article
				class="prose prose-slate max-w-none min-w-0 dark:prose-invert prose-headings:scroll-mt-24 prose-headings:text-highlighted prose-h2:border-b prose-h2:border-border prose-h2:pb-3 prose-a:font-medium prose-a:text-primary prose-a:underline-offset-4 hover:prose-a:underline prose-code:rounded prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:text-highlighted prose-code:before:content-none prose-code:after:content-none prose-pre:border prose-pre:border-border prose-pre:bg-elevated prose-th:text-highlighted prose-td:border-border prose-th:border-border"
			>
				<ContentRenderer :value="document" />
			</article>
			<slot name="footer" />
		</component>
	</DetailColumns>
</template>

<script setup lang="ts">
import type { TocLink } from '@nuxt/content'

import { ShowcaseCard } from '#components'
import type { ContentBreadcrumb } from '~/utils/contentBreadcrumbs'

type ContentValue = object & {
	body?: {
		toc?: {
			links?: TocLink[]
		}
	}
}

const props = defineProps<{
	document: ContentValue
	framed?: boolean
	breadcrumbs?: ContentBreadcrumb[]
	breadcrumbLabel?: string
	showTableOfContents?: boolean
	tableOfContentsTitle?: string
}>()

const tocLinks = computed(() => props.document.body?.toc?.links ?? [])
const hasTableOfContents = computed(() =>
	Boolean(props.showTableOfContents && tocLinks.value.length),
)
</script>
