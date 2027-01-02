<script setup lang="ts">
import type { CursorPage } from '~/types/app'

defineProps<{
	page: CursorPage
	pagination: ReturnType<typeof useCursorPagination>
	pending: boolean
	containerResponsive?: boolean
}>()
</script>

<template>
	<CursorPagination
		:page="page"
		:can-go-previous="pagination.canGoPrevious(page)"
		:can-go-next="pagination.canGoNext(page)"
		:pending="pending"
		:container-responsive="containerResponsive"
		@first="pagination.first()"
		@previous="pagination.previous(page)"
		@next="pagination.next(page)"
		@last="pagination.last()"
	/>
</template>
