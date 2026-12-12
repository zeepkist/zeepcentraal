<template>
	<ShowcasePage>
		<PageHeader title-only :title="t('pages.developer.title')" />
		<div class="grid gap-4 md:grid-cols-2">
			<ContentResourceCard v-for="link in links" :key="link.to" v-bind="link" />
		</div>
	</ShowcasePage>
</template>
<script setup lang="ts">
usePageSeo('developer')
defineOgImage('Developer.takumi', { slug: 'developer' }, { cacheMaxAgeSeconds: 604_800 })
const { t } = useAppI18n()
const links = computed(() => [
	{
		to: '/developer/graphql',
		icon: 'code' as const,
		title: t('developer.graphql.title'),
		description: t('developer.graphql.description'),
	},
	{
		to: 'https://discord.gg/zEeHqdPQWQ',
		icon: 'brand-discord' as const,
		title: t('developer.moddingDiscord.title'),
		description: t('developer.moddingDiscord.description'),
		external: true,
	},
])
</script>
