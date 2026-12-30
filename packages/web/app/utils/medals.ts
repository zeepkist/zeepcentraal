export enum MedalTier {
	Bronze = 0,
	Silver = 1,
	Gold = 2,
	Author = 3,
	Expert = 4,
	Apex = 5,
	Phantom = 6,
}

export const MEDALS = [
	{
		key: 'phantom',
		labelKey: 'medals.phantom',
		tier: MedalTier.Phantom,
		src: '/assets/medals/MED_Phantom.png',
		color: '#bfa7ff',
	},
	{
		key: 'apex',
		labelKey: 'medals.apex',
		tier: MedalTier.Apex,
		src: '/assets/medals/MED_Apex.png',
		color: '#86dbe4',
	},
	{
		key: 'expert',
		labelKey: 'medals.expert',
		tier: MedalTier.Expert,
		src: '/assets/medals/MED_Expert.png',
		color: '#209c8b',
	},
	{
		key: 'author',
		labelKey: 'medals.author',
		tier: MedalTier.Author,
		src: '/assets/medals/MED_Author.png',
		color: '#873694',
	},
	{
		key: 'gold',
		labelKey: 'medals.gold',
		tier: MedalTier.Gold,
		src: '/assets/medals/MED_Gold.png',
		color: '#efcf32',
	},
	{
		key: 'silver',
		labelKey: 'medals.silver',
		tier: MedalTier.Silver,
		src: '/assets/medals/MED_Silver.png',
		color: '#c0c0c0',
	},
	{
		key: 'bronze',
		labelKey: 'medals.bronze',
		tier: MedalTier.Bronze,
		src: '/assets/medals/MED_Bronze.png',
		color: '#80694d',
	},
] as const

export type MedalKey = (typeof MEDALS)[number]['key']
export type MedalCounts = Record<MedalKey | 'none', number>
export type MedalFilter = MedalKey | 'none' | 'all'

export function normalizeMedalFilter(value: unknown): MedalFilter {
	if (value === 'none') return value
	return MEDALS.find(({ key }) => key === value)?.key ?? 'all'
}

export function formatMedalSettlementDuration(milliseconds: number, singleUnit = false): string {
	if (singleUnit) {
		if (milliseconds >= 86_400_000) return `${Math.floor(milliseconds / 86_400_000)}d`
		if (milliseconds >= 3_600_000) return `${Math.floor(milliseconds / 3_600_000)}h`
		if (milliseconds >= 60_000) return `${Math.floor(milliseconds / 60_000)}m`
		return `${Math.max(1, Math.ceil(milliseconds / 1000))}s`
	}
	const totalMinutes = Math.max(0, Math.ceil(milliseconds / 60_000))
	const days = Math.floor(totalMinutes / 1440)
	const hours = Math.floor(totalMinutes / 60) % 24
	const minutes = totalMinutes % 60
	return `${days ? `${days}d ` : ''}${days || hours ? `${hours}h ` : ''}${minutes}m`
}

export function mapMedalCounts(
	value?: {
		medalPhantom?: number | null
		medalApex?: number | null
		medalExpert?: number | null
		medalAuthor?: number | null
		medalGold?: number | null
		medalSilver?: number | null
		medalBronze?: number | null
		medalNone?: number | null
	} | null,
): MedalCounts {
	return {
		phantom: value?.medalPhantom ?? 0,
		apex: value?.medalApex ?? 0,
		expert: value?.medalExpert ?? 0,
		author: value?.medalAuthor ?? 0,
		gold: value?.medalGold ?? 0,
		silver: value?.medalSilver ?? 0,
		bronze: value?.medalBronze ?? 0,
		none: value?.medalNone ?? 0,
	}
}
