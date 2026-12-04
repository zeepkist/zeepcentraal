<script setup lang="ts">
const { t } = useAppI18n()
useSeoMeta({ title: () => t('auth.ghostValidation'), robots: 'noindex, nofollow' })
</script>

<template>
	<ShowcasePage>
		<PageHeader title-only :title="t('auth.ghostValidation')" />
		<GhostValidationReview />
	</ShowcasePage>
</template>
