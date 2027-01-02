import type { LevelSummary } from '~/types/app'

import { getLevelDisplayName } from './levelDisplay'

export type LevelSummarySource = {
	id: number
	xxHash: string
	adventure: boolean
	dateCreated: unknown
	levelItems: {
		nodes: Array<{
			name: string
			imageUrl: string
			fileUid: string
			fileAuthor: string
			createdAt?: unknown
			workshopId: unknown
			validationTimeAuthor: number
			validationTimeGold: number
			validationTimeSilver: number
			validationTimeBronze: number
			author: { steamId: unknown; steamName: string | null } | null
		}>
	}
	levelPoints?: { points: number; rating: number } | null
	records?: { totalCount: number }
	periodRecords?: { totalCount: number }
	personalBestGlobals?: { totalCount: number }
	votes?: { totalCount: number }
	viewerFavourites?: { totalCount: number }
	worldRecordGlobal?: {
		record: { id?: number; time: number; medal?: number | null } | null
		user: { steamId: unknown; steamName: string | null } | null
	} | null
}

export function mapLevelSummary(
	node: LevelSummarySource,
	recordCount = node.records?.totalCount,
): LevelSummary {
	const item = node.levelItems.nodes[0]
	return {
		id: node.id,
		xxHash: node.xxHash,
		favourited: (node.viewerFavourites?.totalCount ?? 0) > 0,
		fileUid: item?.fileUid,
		fileAuthor: item?.fileAuthor,
		name: getLevelDisplayName(item?.name, node.xxHash),
		imageUrl: item?.imageUrl,
		authorName: item?.author?.steamName,
		authorSteamId: item?.author?.steamId == null ? null : String(item.author.steamId),
		workshopId: item?.workshopId == null ? null : String(item.workshopId),
		adventure: node.adventure,
		dateCreated: String(node.dateCreated),
		...(item && !('createdAt' in item)
			? {}
			: { publishedAt: item?.createdAt == null ? null : String(item.createdAt) }),
		points: node.levelPoints?.points,
		rating: node.levelPoints?.rating,
		recordCount,
		personalBestCount: node.personalBestGlobals?.totalCount,
		voteCount: node.votes?.totalCount,
		worldRecordId: node.worldRecordGlobal?.record?.id,
		worldRecordTime: node.worldRecordGlobal?.record?.time,
		worldRecordMedal: node.worldRecordGlobal?.record?.medal,
		worldRecordAuthorName: node.worldRecordGlobal?.user?.steamName,
		worldRecordAuthorSteamId:
			node.worldRecordGlobal?.user?.steamId == null
				? null
				: String(node.worldRecordGlobal.user.steamId),
		medals: item
			? {
					author: item.validationTimeAuthor,
					gold: item.validationTimeGold,
					silver: item.validationTimeSilver,
					bronze: item.validationTimeBronze,
				}
			: null,
	}
}
