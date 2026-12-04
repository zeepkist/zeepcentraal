<script setup lang="ts">
import ZslEditor from '~/components/admin/ZslEditor.vue'

const { t } = useAppI18n()
useSeoMeta({ title: () => t('auth.zslManagement'), robots: 'noindex, nofollow' })
</script>

<template>
	<ShowcasePage>
		<PageHeader title-only :title="t('auth.zslManagement')" />
		<ZslEditor />
	</ShowcasePage>
</template>
