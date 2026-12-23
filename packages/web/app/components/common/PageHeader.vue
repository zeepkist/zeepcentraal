<template>
	<header :class="{ 'mb-6 flex flex-col gap-4 border-b border-border pb-6': !titleOnly }">
		<div
			class="flex flex-wrap justify-between gap-4"
			:class="titleOnly ? 'items-center' : 'items-start'"
		>
			<div :class="titleOnly ? 'min-w-0' : 'max-w-3xl'">
				<PageBreadcrumbs
					v-if="!titleOnly && breadcrumbs?.length && breadcrumbLabel"
					:items="breadcrumbs"
					:label="breadcrumbLabel"
				/>
				<p
					v-else-if="!titleOnly && eyebrow"
					class="text-sm font-semibold uppercase tracking-wide text-primary"
				>
					{{ eyebrow }}
				</p>
				<PageTitle
					:title="title"
					:style="titleTransitionStyle"
					:data-shared-transition-target="titleTransitionStyle ? 'title' : undefined"
				/>
				<p
					v-if="!titleOnly && description"
					class="mt-3 text-base text-muted-foreground md:text-lg"
				>
					{{ description }}
				</p>
			</div>
			<slot name="actions" />
		</div>
	</header>
</template>

<script setup lang="ts">
import type { StyleValue } from 'vue'

import type { ContentBreadcrumb } from '~/utils/contentBreadcrumbs'

defineProps<{
	breadcrumbLabel?: string
	breadcrumbs?: ContentBreadcrumb[]
	eyebrow?: string
	title: string
	description?: string
	titleOnly?: boolean
	titleTransitionStyle?: StyleValue
}>()
</script>
