<script setup lang="ts">
definePageMeta({ path: '/totw/overall/:season?', key: (route) => route.path })

const { t } = useAppI18n()
</script>

<template>
	<TournamentOverallPage :type="0" :title="t('pages.totw.title')" />
</template>
