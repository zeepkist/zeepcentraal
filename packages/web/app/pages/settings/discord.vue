<script setup lang="ts">
const { t } = useAppI18n()

usePageSeo('settings')
defineOgImage('Settings.takumi', { slug: 'settings' }, { cacheMaxAgeSeconds: 604_800 })
</script>

<template>
	<ShowcasePage>
		<PageHeader title-only :title="t('settings.discord.page.title')" />
		<DiscordSettingsPanel />
	</ShowcasePage>
</template>
