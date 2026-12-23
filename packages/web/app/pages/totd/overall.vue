<script setup lang="ts">
definePageMeta({ path: '/totd/overall/:season?', key: (route) => route.path })

const { t } = useAppI18n()
</script>

<template>
	<TournamentOverallPage :type="2" :title="t('pages.totd.title')" />
</template>
