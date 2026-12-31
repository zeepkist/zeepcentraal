import { discordPageUrl } from '~/utils/discordPreview'

export function useUnsoapedPreview(title: () => string, description: string) {
	const route = useRoute()
	const site = useSiteConfig()
	useSeoMeta({
		title,
		description,
		robots: 'noindex',
	})
	useDiscordComponentEmbed(() => ({
		title: title(),
		description,
		image: '/assets/unsoaped/og-image.avif',
		accentColor: 0xe6ff55,
		links: [
			{
				label: 'Community Unsoaped',
				url: discordPageUrl('/unsoaped', route.query, site.url),
			},
			{
				label: 'Your Unsoaped',
				url: discordPageUrl('/unsoaped/me', route.query, site.url),
			},
		],
	}))
}
