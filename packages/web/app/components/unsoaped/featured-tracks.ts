export type FeaturedTrack = TrackPhoto & {
	author: string
	authorSteamId: string
	event: string
	eventType: string
	entrants: number
	workshopId: number
	uid: string
}

export type TrackPhoto = {
	name: string
	to: string
	image: string
	author?: string
	authorSteamId?: string
}
