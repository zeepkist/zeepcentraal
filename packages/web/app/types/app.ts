import type { TablerIconName } from '~/utils/icons'
import type { MedalCounts } from '~/utils/medals'

export type NavItem = {
	to: string
	labelKey: string
	descriptionKey?: string
	icon?: TablerIconName
	children?: NavItem[]
	prefetchOn?: 'interaction'
}

export type PlaceholderPage = {
	key: string
	icon: TablerIconName
	to: string
}

export type SessionUser = {
	id: number
	steamId: string
	steamName?: string
	discordId?: string | null
}

export type MedalTimes = {
	author: number
	gold: number
	silver: number
	bronze: number
	expert?: number | null
	phantom?: number | null
	apex?: number | null
	dueAt?: string | null
	eligiblePbCount?: number
}

export type RecordResultStatus = 'personal-best' | 'world-record'
export type RecordLiveStatus = 'connecting' | 'live' | 'paused' | 'error'

export type RecordHistoryRow = {
	medal?: number | null
	id: number
	time: number
	dateCreated: string
	userId: number
	userSteamId?: string | null
	userName?: string | null
	levelId: number
	levelXxHash: string
	levelName: string
	levelPosition?: number | null
	contributionRank?: number | null
	levelPoints?: number | null
	levelDecayedPoints?: number | null
	playerDecayedPoints?: number | null
	levelDecayMultiplier?: number | null
	globalDecayMultiplier?: number | null
	pbOrWr?: RecordResultStatus | null
	pinned?: boolean
}

export type RecordHistoryUpdate = {
	sequence: number
	records: RecordHistoryRow[]
}

export type LevelSummary = {
	id: number
	levelItemId?: number
	xxHash: string
	favourited: boolean
	fileUid?: string | null
	fileAuthor?: string | null
	publiclyVisible?: boolean
	name: string
	imageUrl?: string | null
	authorName?: string | null
	authorSteamId?: string | null
	authorId?: string | null
	workshopId?: string | null
	trackLength?: number | null
	adventure: boolean
	dateCreated: string
	points?: number | null
	publishedAt?: string | null
	rating?: number | null
	voteCount?: number
	recordCount?: number
	personalBestCount?: number
	worldRecordId?: number | null
	worldRecordTime?: number | null
	worldRecordMedal?: number | null
	worldRecordAuthorName?: string | null
	worldRecordAuthorSteamId?: string | null
	medals?: MedalTimes | null
}

export type LocalPlaylistLevel = {
	UID: string
	WorkshopID: number
	Name: string
	Author: string
	xxHash?: string
	imageUrl?: string
}

export type WorkshopSummary = {
	workshopId: string
	name: string
	imageUrl: string | null
	authorSteamId: string
	authorName: string | null
	createdAt: string
	updatedAt: string
	fileSize: number
	levelCount: number | null
}

export type LocalPlaylist = {
	id: string
	name: string
	roundLength: number
	shufflePlaylist: boolean
	levels: LocalPlaylistLevel[]
	createdAt: string
	updatedAt: string
}

export type PlaylistImportReport = {
	normalizedFields: string[]
	skippedDuplicates: string[]
	skippedInvalid: number
	truncatedOverflow: number
	unresolvedLegacyUids: string[]
}

export type LevelWorldRecordDisplay = {
	medal?: number | null
	recordId?: number
	time: number
	dateCreated?: string
	userName?: string | null
	userSteamId?: string | null
}

export type LevelWorldRecordSummary = LevelWorldRecordDisplay & {
	recordId: number
	dateCreated: string
}

export type LevelScoreInsights = {
	complexityConfidence?: number | null
	complexityScore?: number | null
	evidenceModifier?: number | null
	fieldStrength?: number | null
	lengthModifier?: number | null
	qualityModifier?: number | null
	qualityScore?: number | null
	skillAlignment?: number | null
	skillConfidence?: number | null
	skillSampleSize?: number | null
	skillScore?: number | null
	skillSeparation?: number | null
	voteAdjustment?: number | null
}

export type UserSummary = {
	medals?: MedalCounts
	id: number
	steamId: string
	steamName: string
	rank?: number | null
	points?: number | null
	totalPoints?: number | null
	worldRecords?: number | null
}

export type OmniSearchUserResult = {
	kind: 'user'
	id: number
	steamId: string
	name: string
	rank: number | null
}

export type OmniSearchLevelResult = {
	kind: 'level'
	id: number
	xxHash: string
	name: string
	authorName: string | null
	imageUrl: string | null
	points: number | null
	rating: number | null
	voteCount: number
}

export type OmniSearchResult = OmniSearchUserResult | OmniSearchLevelResult

export type StatisticMetric = {
	key: string
	label: string
	value: string
	valueLabel?: string
	icon?: TablerIconName
	details?: Array<{ label: string; value: string }>
	to?: string
}

export type UserProfileSummary = {
	medals?: MedalCounts
	id: number
	steamId: string
	steamName: string | null
	dateCreated: string
	rank: number | null
	rankedPoints: number
	totalPoints: number
	records: number
	personalBests: number
	worldRecords: number
	levels: number
}

export type UserCareerHistoryPoint = {
	date: string
	rankedPoints: number
	rank: number | null
}

export type UserCareerSecondaryHistoryPoint = {
	date: string
	totalPoints: number
	worldRecords: number
}

export type UserSuperLeagueRoundResult = {
	id: number
	round: number
	name: string
	eventDate: string
	position: number
	points: number
	counted: boolean
}

export type UserSuperLeagueSummary = {
	id: number
	name: string
	startDate: string
	endDate: string
	bestOf: number
	position: number | null
	points: number | null
	rounds: UserSuperLeagueRoundResult[]
	schedule: Array<
		Omit<UserSuperLeagueRoundResult, 'position' | 'points'> & {
			position: number | null
			points: number | null
		}
	>
}

export type UserAchievementPreviewItem = {
	key: string
	label: string
	icon: TablerIconName
}

export type UserCosmeticCategoryPreview = {
	key: string
	label: string
	icon: TablerIconName
	rarest?: string | null
	mostUsed?: string | null
}

export type UserCosmeticProgressPreview = {
	unlocked?: number | null
	total?: number | null
	percentage?: number | null
	categories: UserCosmeticCategoryPreview[]
}

export type CursorPage = {
	startCursor?: string | null
	endCursor?: string | null
	hasNextPage: boolean
	hasPreviousPage: boolean
}

export type SortOption<T extends string = string> = { label: string; value: T }

export type SteamNewsItem = {
	id: string
	title: string
	url: string
	author: string
	date: string
	contents: string
	imageUrl?: string
}

export type ZslRoundSummary = {
	id: number
	round: number
	name: string
	eventDate: string
}

export type ZslSeasonSummary = {
	id: number
	name: string
	startDate: string
	endDate: string
	rounds: ZslRoundSummary[]
}

export type ZslStanding = {
	recordId?: string
	medal?: number | null
	userId: number
	pinned?: boolean
	position: number
	points: number
	levelsPlayed?: number
	roundPoints?: Array<number | null>
	steamId: string | null
	steamName: string | null
	time?: number
}

export type LocaleOption = {
	code: string
	name: string
}

export type HeroAction = {
	label: string
	description?: string
	href: string
	icon: TablerIconName
	external?: boolean
	primary?: boolean
}

export type HeroMetric = {
	label: string
	value: string
	icon: TablerIconName
	muted?: boolean
}

export type HeroPanel = {
	title: string
	description: string
	icon: TablerIconName
	features?: string[]
}

export type DashboardChartEntry = {
	image?: string
	key: string
	label: string
	value: number
	formattedValue: string
	color: string
}

export type DashboardPeriodData<T> = {
	today: T
	month: T
}

export type DashboardStatisticsMetric = {
	key: string
	label: string
	value: string
	icon: TablerIconName
}

export type DashboardStatisticsChart = {
	key: string
	title: string
	description: string
	icon: TablerIconName
	data: DashboardPeriodData<DashboardChartEntry[]>
	total: DashboardPeriodData<string>
}

export type RecordTelemetryChart = {
	key: string
	title: string
	description: string
	icon: TablerIconName
	entries: DashboardChartEntry[]
	totalLabel: string
	unavailable?: boolean
}

export type RecordTelemetryModel = {
	minimumVersionLabel: string
	emptyLabel: string
	unavailableLabel: string
	overviewMetrics: DashboardStatisticsMetric[]
	charts: RecordTelemetryChart[]
	driverInputs: {
		title: string
		description: string
		icon: TablerIconName
		steering: DashboardChartEntry[]
		steeringTotalLabel: string
		actions: DashboardStatisticsMetric[]
		unavailable?: boolean
	}
}

export type LevelTelemetryChart = RecordTelemetryChart
export type LevelTelemetryModel = RecordTelemetryModel

export type DashboardStatisticsModel = {
	distanceMetrics: DashboardStatisticsMetric[]
	periodSelectorLabel: string
	periodDescription: string
	minimumVersionLabel: string
	todayLabel: string
	monthLabel: string
	emptyLabel: string
	charts: DashboardStatisticsChart[]
	averageSpeed: {
		title: string
		description: string
		data: DashboardPeriodData<string>
	}
	averageGforce: {
		title: string
		description: string
		data: DashboardPeriodData<string>
	}
	driverInputs: {
		title: string
		description: string
		icon: TablerIconName
		steering: DashboardPeriodData<DashboardChartEntry[]>
		steeringTotal: DashboardPeriodData<string>
		actions: DashboardPeriodData<DashboardStatisticsMetric[]>
	}
}
