<template>
	<ShowcasePage>
		<ContentDocument
			:document="document"
			:breadcrumbs="breadcrumbs"
			:breadcrumb-label="breadcrumbLabel"
			:show-table-of-contents="showTableOfContents"
			:table-of-contents-title="tableOfContentsTitle"
			framed
		>
			<template #header>
				<PageHeader title-only :title="document.title" class="mb-6">
					<template v-if="document.editPath" #actions>
						<ContentEditLink :path="document.editPath" />
					</template>
				</PageHeader>
			</template>
			<template #footer><slot name="footer" /></template>
		</ContentDocument>
	</ShowcasePage>
</template>

<script setup lang="ts">
import type { TocLink } from '@nuxt/content'

import type { ContentBreadcrumb } from '~/utils/contentBreadcrumbs'

type ContentPageDocument = object & {
	title: string
	description: string
	editPath?: string
	body?: {
		toc?: {
			links?: TocLink[]
		}
	}
}

defineProps<{
	breadcrumbLabel?: string
	breadcrumbs?: ContentBreadcrumb[]
	document: ContentPageDocument
	showTableOfContents?: boolean
	tableOfContentsTitle?: string
}>()
</script>
