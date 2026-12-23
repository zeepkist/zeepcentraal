<template>
	<SidebarPanel icon="adjustments" :title="title" :count="resultCountLabel">
		<form class="grid gap-4" @submit.prevent="$emit('apply')">
			<UFormField :label="searchLabel">
				<UInput
					:model-value="search"
					class="w-full"
					:placeholder="searchPlaceholder"
					@update:model-value="$emit('update:search', String($event))"
				>
					<template #leading>
						<TablerIcon name="search" class="size-4 text-muted-foreground" />
					</template>
				</UInput>
			</UFormField>
			<UFormField :label="sortLabel">
				<USelect
					:model-value="sort"
					:items="sortOptions"
					class="w-full"
					@update:model-value="$emit('update:sort', String($event))"
				/>
			</UFormField>
			<UFormField :label="tagsLabel">
				<USelectMenu
					:model-value="tags"
					:items="tagOptions"
					:loading="tagOptionsPending"
					:placeholder="tagsPlaceholder"
					class="w-full"
					value-key="value"
					multiple
					clear
					@update:model-value="
						$emit('update:tags', Array.isArray($event) ? $event.map(String) : [])
					"
				/>
			</UFormField>
			<USwitch
				:model-value="essentialsOnly"
				:label="essentialsOnlyLabel"
				@update:model-value="$emit('update:essentialsOnly', Boolean($event))"
			/>
			<UButton type="submit" color="primary" block>{{ applyLabel }}</UButton>
		</form>
	</SidebarPanel>
</template>

<script setup lang="ts">
import type { SortOption } from '~/types/app'

defineProps<{
	title: string
	resultCountLabel: string
	search: string
	sort: string
	essentialsOnly: boolean
	tags: string[]
	tagOptions: SortOption[]
	tagOptionsPending: boolean
	searchLabel: string
	searchPlaceholder: string
	sortLabel: string
	essentialsOnlyLabel: string
	tagsLabel: string
	tagsPlaceholder: string
	applyLabel: string
	sortOptions: SortOption[]
}>()

defineEmits<{
	'update:search': [value: string]
	'update:sort': [value: string]
	'update:essentialsOnly': [value: boolean]
	'update:tags': [value: string[]]
	apply: []
}>()
</script>
