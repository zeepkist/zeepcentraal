<script setup lang="ts">
definePageMeta({ path: '/totm/overall/:season?', key: (route) => route.path })

const { t } = useAppI18n()
</script>

<template>
	<TournamentOverallPage :type="1" :title="t('pages.totm.title')" />
</template>
