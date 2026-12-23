<script setup lang="ts">
const { t } = useAppI18n()
</script>

<template>
	<div
		role="status"
		class="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground"
	>
		<TablerIcon name="loader-2" class="size-4 motion-safe:animate-spin" />
		{{ t('common.loading') }}
	</div>
</template>
