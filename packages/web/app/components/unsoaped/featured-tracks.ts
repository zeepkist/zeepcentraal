export const featuredTracks = [
	{
		name: 'Treeline Escape - Kerki #7',
		author: 'St Nicholas',
		authorSteamId: '76561198047403251',
		image: 'https://cdn.zeepki.st/thumbnails/01KX91DAE37WG7A4GR25B89PST.jpg',
		to: '/level/585BD6F251109B8F591FAC6245B1040A',
		event: '/totd/2026-11-12',
		eventType: 'Track of the Day',
		entrants: 55,
		workshopId: 3380655594,
		uid: '01122024-174741686-St Nicholas-455428396431-782',
	},
	{
		name: 'Remnant',
		author: 'PlusMicron',
		authorSteamId: '76561199186342067',
		image: 'https://cdn.zeepki.st/thumbnails/01KX909E7FT0YJQM863CPCEKXD.jpg',
		to: '/level/3A6178C701003F55D846BDE079A209FD',
		event: '/totd/2026-11-14',
		eventType: 'Track of the Day',
		entrants: 54,
		workshopId: 3755105873,
		uid: 'mlU6cscRDUmrNWN_PlusMicron',
	},
	{
		name: 'Concrete Jungle',
		author: 'mori_cinis',
		authorSteamId: '76561198158497194',
		image: 'https://cdn.zeepki.st/thumbnails/01KX90ADX03KE18G93BA8HVPD8.jpg',
		to: '/level/6AA212DB42F517E2345E71A73113C337',
		event: '/totw/2026-w35',
		eventType: 'Track of the Week',
		entrants: 109,
		workshopId: 3726113574,
		uid: 'un0O-fA7-0-TBsm_mori_cinis',
	},
	{
		name: 'COTD #160 - Rockfall',
		author: 'Noxitu',
		authorSteamId: '76561198126038296',
		image: 'https://cdn.zeepki.st/thumbnails/01M1S88EZRP7YZF3XC88ES78TD.jpg',
		to: '/level/BCB2463B787E45D1E023DB63BF4843B8',
		event: '/totw/2026-w43',
		eventType: 'Track of the Week',
		entrants: 104,
		workshopId: 3795139037,
		uid: 'rq3LEaVD70KqDCw_Noxitu',
	},
	{
		name: 'w ü d',
		author: '[MMM]Victor',
		authorSteamId: '76561199380118922',
		image: 'https://cdn.zeepki.st/thumbnails/01M30KSH4TZJV74H48N6VETMG3.jpg',
		to: '/level/907A8BD1BF2890AA7592A8CBC57CABCD',
		event: '/totm/2026-10',
		eventType: 'Track of the Month',
		entrants: 149,
		workshopId: 3805404625,
		uid: 'LoK41jChI0OnEPP_[EG]Victor',
	},
	{
		name: '03 - Tavgha',
		author: 'null/plexus',
		authorSteamId: '76561198104372256',
		image: 'https://cdn.zeepki.st/thumbnails/01KX909TZ437RXJEH9EWCR8JC1.jpg',
		to: '/level/DF20CB321FCDAEBFD03625EC4F6831E2',
		event: '/totm/2026-11',
		eventType: 'Track of the Month',
		entrants: 128,
		workshopId: 3742329275,
		uid: '6dV1ObwcPka4-Oy_Shattersmith',
	},
] as const

export const mostPlayedCreation = {
	name: 'PCDJ #1 - RITUAL',
	to: '/level/344D4D6CF6C385A88B3DB9F768624FE8',
	image: 'https://cdn.zeepki.st/thumbnails/01KX9EZ5WH1K8STKZ97TDZE6FP.jpg',
} as const

export const trackThumbnails: Readonly<Record<string, string>> = {
	'63a682fa35e163be56a19a3516207b48':
		'https://cdn.zeepki.st/thumbnails/01KX96N8G78M5NE70PD3F812QG.jpg',
	'861d3a989d704aa727f2f926a913b5d3':
		'https://cdn.zeepki.st/thumbnails/01KY8CJYWAY15EQ3GZ8XE4GP6D.jpg',
	'907a8bd1bf2890aa7592a8cbc57cabcd':
		'https://cdn.zeepki.st/thumbnails/01M30KSH4TZJV74H48N6VETMG3.jpg',
}

export type TrackPhoto = {
	name: string
	to: string
	image: string
	author?: string
	authorSteamId?: string
}
