import { sql } from 'drizzle-orm'
import {
	type AnyPgColumn,
	bigint,
	boolean,
	check,
	date,
	doublePrecision,
	foreignKey,
	index,
	integer,
	jsonb,
	numeric,
	pgPolicy,
	pgRole,
	pgSchema,
	pgTable,
	pgView,
	primaryKey,
	real,
	smallint,
	text,
	timestamp,
	unique,
	uniqueIndex,
	varchar,
} from 'drizzle-orm/pg-core'

import { DEFAULT_VOTE_RATING } from './config'

// Read-only projection for computed lobby filtering and sorting. Diesel owns SQL.
export const lobbyListing = pgView('lobby_listing', {
	id: bigint({ mode: 'bigint' }).notNull(),
	roomName: text('room_name').notNull(),
	hostId: bigint('host_id', { mode: 'bigint' }).notNull(),
	players: integer().notNull(),
	playerLimit: integer('player_limit').notNull(),
	isPublic: boolean('is_public').notNull(),
	peakPlayers: integer('peak_players').notNull(),
	peakTime: timestamp('peak_time', { withTimezone: true, mode: 'string' }).notNull(),
	firstSeen: timestamp('first_seen', { withTimezone: true, mode: 'string' }).notNull(),
	lastSeen: timestamp('last_seen', { withTimezone: true, mode: 'string' }).notNull(),
	closedAt: timestamp('closed_at', { withTimezone: true, mode: 'string' }),
	durationSeconds: doublePrecision('duration_seconds').notNull(),
	occupancy: doublePrecision(),
	availableCapacity: boolean('available_capacity').notNull(),
	levelName: text('level_name'),
	levelAuthor: text('level_author'),
	levelWorkshopId: bigint('level_workshop_id', { mode: 'bigint' }),
	levelAuthorSteamId: bigint('level_author_steam_id', { mode: 'bigint' }),
	roundTime: doublePrecision('round_time'),
	gameState: integer('game_state'),
	levelsPlayed: bigint('levels_played', { mode: 'bigint' }),
}).existing()

export const lobbyPlayedLevel = pgView('lobby_played_level', {
	lobbyId: bigint('lobby_id', { mode: 'bigint' }).notNull(),
	levelUid: text('level_uid').notNull(),
	workshopId: bigint('workshop_id', { mode: 'bigint' }).notNull(),
	xxHash: text('xx_hash').notNull(),
	name: text().notNull(),
	imageUrl: text('image_url').notNull(),
	authorName: text('author_name'),
}).existing()

// Read-only views managed by the Adventure Diesel migration.
export const adventureLevelMembership = pgView('adventure_level_membership', {
	series: text().notNull(),
	idLevel: integer('id_level').notNull(),
}).existing()
export const adventureLeaderboardScope = pgView('adventure_leaderboard_scope', {
	series: text().notNull(),
	totalLevels: integer('total_levels').notNull(),
}).existing()
export const adventureLeaderboardEntry = pgView('adventure_leaderboard_entry', {
	series: text().notNull(),
	idUser: integer('id_user').notNull(),
	completedLevels: integer('completed_levels').notNull(),
	totalLevels: integer('total_levels').notNull(),
	remainingLevels: integer('remaining_levels').notNull(),
	totalTimeMs: bigint('total_time_ms', { mode: 'bigint' }).notNull(),
	isComplete: boolean('is_complete').notNull(),
	completedLevelIds: integer('completed_level_ids').array().notNull(),
	rank: integer().notNull(),
}).existing()

export const zcPrivate = pgSchema('zc_private')

export const workshopScanRequest = zcPrivate.table(
	'workshop_scan_request',
	{
		workshopId: bigint('workshop_id', { mode: 'bigint' }).primaryKey(),
		lastRequestedAt: timestamp('last_requested_at', {
			withTimezone: true,
			mode: 'string',
		}).notNull(),
		lastScannedUpdatedAt: timestamp('last_scanned_updated_at', {
			withTimezone: true,
			mode: 'string',
		}),
		reconcilePending: boolean('reconcile_pending').notNull().default(false),
	},
	(table) => [check('workshop_scan_request_workshop_id_check', sql`${table.workshopId} > 0`)],
)

export const userMedalCountDirty = zcPrivate.table('user_medal_count_dirty', {
	idUser: integer('id_user')
		.primaryKey()
		.references(() => user.id, { onDelete: 'cascade' }),
	revision: bigint({ mode: 'bigint' }).notNull().generatedAlwaysAsIdentity(),
})

// Streamkist schema is managed only by Diesel migrations.
export const streamkist = pgSchema('streamkist')
export const streamkistGuilds = streamkist.table(
	'guilds',
	{
		guildId: text('guild_id').primaryKey(),
		watchLimit: integer('watch_limit').notNull().default(1),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [check('guilds_watch_limit_check', sql`${table.watchLimit} IN (1, 3, 5)`)],
)
export const streamkistCategories = streamkist.table('twitch_categories', {
	gameId: text('game_id').primaryKey(),
	name: text('name').notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
})
export const streamkistChannels = streamkist.table(
	'channels',
	{
		id: bigint('id', { mode: 'bigint' }).primaryKey().generatedByDefaultAsIdentity(),
		guildId: text('guild_id')
			.notNull()
			.references(() => streamkistGuilds.guildId),
		channelId: text('channel_id').notNull(),
		gameId: text('game_id')
			.notNull()
			.references(() => streamkistCategories.gameId),
		minimumViewers: integer('minimum_viewers').notNull().default(0),
		allowCategorySwitches: boolean('allow_category_switches').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
	},
	(table) => [
		check('channels_minimum_viewers_check', sql`${table.minimumViewers} >= 0`),
		uniqueIndex('streamkist_channels_active')
			.on(table.guildId, table.channelId, table.gameId)
			.where(sql`${table.deletedAt} IS NULL`),
		index('streamkist_channels_guild')
			.on(table.guildId)
			.where(sql`${table.deletedAt} IS NULL`),
	],
)
export const streamkistStreams = streamkist.table(
	'streams',
	{
		id: bigint('id', { mode: 'bigint' }).primaryKey().generatedByDefaultAsIdentity(),
		watchId: bigint('watch_id', { mode: 'bigint' })
			.notNull()
			.references(() => streamkistChannels.id),
		streamId: text('stream_id').notNull(),
		userId: text('user_id').notNull(),
		messageId: text('message_id').unique(),
		snapshot: jsonb('snapshot').notNull(),
		peakViewers: integer('peak_viewers').notNull().default(0),
		isLive: boolean('is_live').notNull().default(true),
		guildId: text('guild_id')
			.notNull()
			.references(() => streamkistGuilds.guildId),
		channelId: text('channel_id').notNull(),
		policyWatchId: bigint('policy_watch_id', { mode: 'bigint' })
			.notNull()
			.references(() => streamkistChannels.id),
		canonical: boolean('canonical').notNull().default(true),
		trackingState: text('tracking_state').notNull().default('active'),
		activationPending: boolean('activation_pending').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		unique('streams_watch_id_stream_id_key').on(table.watchId, table.streamId),
		check('streams_peak_viewers_check', sql`${table.peakViewers} >= 0`),
		index('streamkist_streams_live')
			.on(table.watchId)
			.where(sql`${table.isLive}`),
		uniqueIndex('streamkist_streams_canonical')
			.on(table.guildId, table.channelId, table.streamId)
			.where(sql`${table.canonical}`),
		index('streamkist_streams_delivered')
			.on(table.streamId, table.updatedAt.desc())
			.where(sql`${table.messageId} IS NOT NULL`),
		index('streamkist_streams_tracking')
			.on(table.guildId, table.trackingState)
			.where(sql`${table.trackingState} <> 'finished' OR ${table.activationPending}`),
		check(
			'streams_tracking_state_check',
			sql`${table.trackingState} IN ('active', 'category_paused', 'limit_paused', 'finished')`,
		),
	],
)
export const streamkistCommandUsage = streamkist.table('command_usage', {
	commandName: text('command_name').primaryKey(),
	usageCount: bigint('usage_count', { mode: 'bigint' }).notNull().default(0n),
	lastUsed: timestamp('last_used', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
})
export const streamkistCommandLog = streamkist.table('command_log', {
	id: bigint('id', { mode: 'bigint' }).primaryKey().generatedByDefaultAsIdentity(),
	commandName: text('command_name').notNull(),
	guildId: text('guild_id'),
	channelId: text('channel_id'),
	executionTime: bigint('execution_time', { mode: 'bigint' }).notNull(),
	options: jsonb('options').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
})
export const streamkistPollLease = streamkist.table(
	'poll_lease',
	{
		id: boolean('id').primaryKey().default(true),
		owner: text('owner').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
	},
	(table) => [check('poll_lease_id_check', sql`${table.id}`)],
)

export const zslProvisionalLevelResult = zcPrivate.table(
	'zsl_provisional_level_result',
	{
		idLevel: integer('id_level')
			.notNull()
			.references((): AnyPgColumn => zslLevel.id),
		idUser: integer('id_user')
			.notNull()
			.references((): AnyPgColumn => user.id),
		time: numeric('time', { precision: 14, scale: 6 }).notNull(),
		timeslot: integer('timeslot').notNull(),
		finalised: boolean('finalised').notNull().default(false),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.default(sql`clock_timestamp()`),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.default(sql`clock_timestamp()`),
	},
	(table) => [
		primaryKey({ columns: [table.idLevel, table.idUser] }),
		check('zsl_provisional_level_result_time_check', sql`${table.time} > 0`),
		check('zsl_provisional_level_result_timeslot_check', sql`${table.timeslot} IN (1,2)`),
	],
)

export const zslTournamentState = zcPrivate.table('zsl_tournament_state', {
	idRound: integer('id_round')
		.primaryKey()
		.references((): AnyPgColumn => zslRound.id),
	owner: text('owner').notNull(),
	leaseUntil: timestamp('lease_until', { withTimezone: true, mode: 'string' }).notNull(),
	state: jsonb('state')
		.notNull()
		.default(sql`'{}'::jsonb`),
	publishedAt: timestamp('published_at', { withTimezone: true, mode: 'string' }),
	dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
		.notNull()
		.default(sql`clock_timestamp()`),
})

export const zslTournamentLevelState = zcPrivate.table(
	'zsl_tournament_level_state',
	{
		idRound: integer('id_round')
			.notNull()
			.references((): AnyPgColumn => zslRound.id),
		timeslot: integer('timeslot').notNull(),
		playlistIndex: integer('playlist_index').notNull(),
		idLevel: integer('id_level').references((): AnyPgColumn => zslLevel.id),
		deadline: timestamp('deadline', { withTimezone: true, mode: 'string' }).notNull(),
		closed: boolean('closed').notNull().default(false),
	},
	(table) => [
		primaryKey({ columns: [table.idRound, table.timeslot, table.playlistIndex] }),
		check('zsl_tournament_level_state_timeslot_check', sql`${table.timeslot} IN (1,2)`),
		check('zsl_tournament_level_state_playlist_index_check', sql`${table.playlistIndex} >= 0`),
	],
)

export const recordValidation = zcPrivate.table(
	'record_validation',
	{
		id: bigint('id', { mode: 'bigint' }).notNull().primaryKey().generatedAlwaysAsIdentity(),
		idRecord: integer('id_record')
			.notNull()
			.references((): AnyPgColumn => record.id),
		idUser: integer('id_user')
			.notNull()
			.references((): AnyPgColumn => user.id),
		idLevel: integer('id_level')
			.notNull()
			.references((): AnyPgColumn => level.id),
		ghostDigest: text('ghost_digest'),
		status: text('status').notNull(),
		report: jsonb('report').notNull(),
		validatorVersion: text('validator_version').notNull(),
		checkedAt: timestamp('checked_at', { withTimezone: true, mode: 'string' }),
		checkedMetadataAt: timestamp('checked_metadata_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.default(sql`'epoch'::timestamptz`),
		updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.default(sql`clock_timestamp()`),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.default(sql`clock_timestamp()`),
	},
	(table) => [
		unique('record_validation_id_record_key').on(table.idRecord),
		index('record_validation_failed_record_idx')
			.on(table.idRecord)
			.where(sql`${table.status} = 'fail'`),
		check(
			'record_validation_status_check',
			sql`${table.status} IN ('pending','pass','fail','uncertain')`,
		),
	],
)

export const recordRun = zcPrivate.table(
	'record_run',
	{
		idUser: integer('id_user')
			.notNull()
			.references((): AnyPgColumn => user.id),
		runUuid: text('run_uuid').notNull(),
		payloadDigest: text('payload_digest').notNull(),
		idRecord: integer('id_record')
			.notNull()
			.references((): AnyPgColumn => record.id),
	},
	(table) => [primaryKey({ columns: [table.idUser, table.runUuid] })],
)

/** Private inspector state. Never exposed through the public GraphQL schema. */
export const levelSubmissionContest = zcPrivate.table(
	'level_submission_contest',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity(),
		threadId: text('thread_id').notNull().unique(),
		guildId: text('guild_id').notNull(),
		forumId: text('forum_id').notNull(),
		title: text().notNull(),
		theme: text().notNull(),
		seasonNumber: integer('season_number').notNull(),
		roundNumber: integer('round_number').notNull(),
		idZslRound: integer('id_zsl_round').references(() => zslRound.id, { onDelete: 'set null' }),
		mappingSource: text('mapping_source').notNull(),
		state: text().notNull().default('open'),
		rules: jsonb().notNull(),
		rulesHash: text('rules_hash').notNull(),
		lastCompleteScan: timestamp('last_complete_scan', { withTimezone: true, mode: 'string' }),
		frozenAt: timestamp('frozen_at', { withTimezone: true, mode: 'string' }),
		currentPlaylistId: bigint('current_playlist_id', { mode: 'bigint' }).references(
			(): AnyPgColumn => levelSubmissionPlaylist.id,
		),
		publication: jsonb()
			.$type<{ digest?: string; messageId?: string; cleanupIds?: string[] }>()
			.notNull()
			.default({}),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(t) => [check('submission_contest_state', sql`${t.state} in ('open', 'frozen')`)],
)

export const levelSubmissions = zcPrivate.table(
	'level_submissions',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity(),
		idContest: bigint('id_contest', { mode: 'bigint' })
			.notNull()
			.references(() => levelSubmissionContest.id),
		messageId: text('message_id').notNull(),
		authorId: text('author_id').notNull(),
		workshopId: bigint('workshop_id', { mode: 'bigint' }).notNull(),
		messageCreatedAt: timestamp('message_created_at', {
			withTimezone: true,
			mode: 'string',
		}).notNull(),
		messageEditedAt: timestamp('message_edited_at', { withTimezone: true, mode: 'string' }),
		state: text().notNull(),
		sourceError: text('source_error'),
		lastSeen: timestamp('last_seen', { withTimezone: true, mode: 'string' }).notNull(),
		latestValidationId: bigint('latest_validation_id', { mode: 'bigint' }).references(
			(): AnyPgColumn => levelSubmissionValidation.id,
		),
		retryCategory: text('retry_category'),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		unique('submission_source_unique').on(t.idContest, t.messageId, t.workshopId),
		index('submission_author').on(t.idContest, t.authorId),
		index('submission_selected').on(t.idContest, t.state),
		index('submission_workshop').on(t.workshopId),
		check('submission_state', sql`${t.state} in ('selected', 'superseded', 'withdrawn')`),
	],
)

export interface SubmissionPayloadMetadata {
	author: string
	byteSize: number
	collaborators: string
	name: string
	objectKey: string
	overrideAuthorName: string
	sha256: string
	uid: string
}
export const levelSubmissionValidation = zcPrivate.table(
	'level_submission_validation',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity(),
		idSubmission: bigint('id_submission', { mode: 'bigint' })
			.notNull()
			.references(() => levelSubmissions.id),
		workshopUpdatedAt: text('workshop_updated_at').notNull(),
		workshopFileSize: bigint('workshop_file_size', { mode: 'number' }).notNull(),
		contentSha256: text('content_sha256'),
		validatorVersion: text('validator_version').notNull(),
		rulesHash: text('rules_hash').notNull(),
		idLevelItem: integer('id_level_item').references(() => levelItem.id, {
			onDelete: 'set null',
		}),
		fileUid: text('file_uid'),
		measurements: jsonb().notNull(),
		failures: jsonb().$type<string[]>().notNull(),
		valid: boolean().notNull(),
		payload: jsonb().$type<SubmissionPayloadMetadata>(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		index('submission_validation_cache').on(t.idSubmission, t.rulesHash, t.validatorVersion),
	],
)

export const levelSubmissionPlaylist = zcPrivate.table(
	'level_submission_playlist',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity(),
		idContest: bigint('id_contest', { mode: 'bigint' })
			.notNull()
			.references(() => levelSubmissionContest.id),
		digest: text().notNull(),
		validCount: integer('valid_count').notNull(),
		objectKey: text('object_key').notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(t) => [unique('submission_playlist_digest').on(t.idContest, t.digest)],
)

export const levelSubmissionPlaylistNotification = zcPrivate.table(
	'level_submission_playlist_notification',
	{
		idContest: bigint('id_contest', { mode: 'bigint' })
			.primaryKey()
			.references(() => levelSubmissionContest.id, { onDelete: 'cascade' }),
		desiredPlaylistId: bigint('desired_playlist_id', { mode: 'bigint' })
			.notNull()
			.references(() => levelSubmissionPlaylist.id),
		deliveredPlaylistId: bigint('delivered_playlist_id', { mode: 'bigint' }).references(
			() => levelSubmissionPlaylist.id,
		),
		messageId: text('message_id'),
		channelId: text('channel_id'),
		attemptPlaylistId: bigint('attempt_playlist_id', { mode: 'bigint' }).references(
			() => levelSubmissionPlaylist.id,
		),
		attemptChannelId: text('attempt_channel_id'),
		attemptStartedAt: timestamp('attempt_started_at', { withTimezone: true, mode: 'string' }),
		nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		index('submission_playlist_notification_due').on(t.nextAttemptAt),
		check(
			'level_submission_playlist_notification_check',
			sql`${t.messageId} IS NULL OR ${t.channelId} IS NOT NULL`,
		),
		check(
			'level_submission_playlist_notification_check1',
			sql`(${t.attemptStartedAt} IS NULL AND ${t.attemptPlaylistId} IS NULL AND ${t.attemptChannelId} IS NULL) OR (${t.attemptStartedAt} IS NOT NULL AND ${t.attemptPlaylistId} IS NOT NULL AND ${t.attemptChannelId} IS NOT NULL)`,
		),
	],
)

export const levelSubmissionPlaylistEntry = zcPrivate.table(
	'level_submission_playlist_entry',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity(),
		idPlaylist: bigint('id_playlist', { mode: 'bigint' })
			.notNull()
			.references(() => levelSubmissionPlaylist.id),
		position: integer().notNull(),
		idValidation: bigint('id_validation', { mode: 'bigint' })
			.notNull()
			.references(() => levelSubmissionValidation.id),
		workshopId: bigint('workshop_id', { mode: 'bigint' }).notNull(),
	},
	(t) => [
		unique('submission_playlist_position').on(t.idPlaylist, t.position),
		unique('submission_playlist_workshop').on(t.idPlaylist, t.workshopId),
	],
)

export const zeepCentraalGraphqlRole = pgRole('zeepcentraal_graphql', {
	createDb: false,
	createRole: false,
	inherit: false,
})

export const level = pgTable(
	'level',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity({
			name: 'level_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		hash: text().notNull(),
		xxHash: text('xx_hash').notNull(),
		simhash: bigint('simhash', { mode: 'bigint' }),
		adventure: boolean().notNull().default(false),
		hasRecords: boolean('has_records').notNull().default(false),
		recordCount: bigint('record_count', { mode: 'number' }).notNull().default(0),
		publiclyVisible: boolean('publicly_visible').notNull().default(false),
		validationMetadataUpdatedAt: timestamp('validation_metadata_updated_at', {
			withTimezone: true,
			mode: 'string',
		})
			.notNull()
			.default(sql`'epoch'::timestamptz`),
		validationInputsUpdatedAt: timestamp('validation_inputs_updated_at', {
			withTimezone: true,
			mode: 'string',
		})
			.notNull()
			.default(sql`'epoch'::timestamptz`),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		index('IX_level_hash').using('btree', table.hash.asc().nullsLast()),
		unique('UQ_level_xx_hash').on(table.xxHash),
		index('IX_level_public_simhash')
			.using('btree', table.simhash, table.id)
			.where(sql`${table.publiclyVisible} = true AND ${table.simhash} IS NOT NULL`),
		index('IX_level_missing_simhash')
			.using('btree', table.id)
			.where(sql`${table.simhash} IS NULL`),
		index('IX_level_date_created_id').using(
			'btree',
			table.dateCreated.desc().nullsLast(),
			table.id.desc().nullsLast(),
		),
		index('IX_level_adventure_date_created_id')
			.using('btree', table.dateCreated.asc().nullsLast(), table.id.asc().nullsLast())
			.where(sql`${table.adventure} = true`),
		index('IX_level_hash_search').using('gin', table.hash.op('gin_trgm_ops')),
		index('IX_level_xx_hash_search').using('gin', table.xxHash.op('gin_trgm_ops')),
		index('IX_level_publicly_visible_id')
			.using('btree', table.id.asc().nullsLast())
			.where(sql`${table.publiclyVisible} = true`),
	],
)

export const levelItem = pgTable(
	'level_item',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity({
			name: 'level_item_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idLevel: integer('id_level').notNull(),
		workshopId: bigint('workshop_id', { mode: 'bigint' }).notNull(),
		authorId: bigint('author_id', { mode: 'bigint' }).notNull(),
		name: text().notNull(),
		imageUrl: text('image_url').notNull(),
		fileAuthor: text('file_author').notNull(),
		fileUid: text('file_uid').notNull(),
		validationTimeExpert: doublePrecision('validation_time_expert'),
		validationTimeApex: doublePrecision('validation_time_apex'),
		validationTimePhantom: doublePrecision('validation_time_phantom'),
		medalPhantomQualifiedAt: timestamp('medal_phantom_qualified_at', {
			withTimezone: true,
			mode: 'string',
		}),
		medalPhantomDueAt: timestamp('medal_phantom_due_at', {
			withTimezone: true,
			mode: 'string',
		}),
		medalPhantomCalculatedAt: timestamp('medal_phantom_calculated_at', {
			withTimezone: true,
			mode: 'string',
		}),
		medalQualifiedAt: timestamp('medal_qualified_at', { withTimezone: true, mode: 'string' }),
		medalDueAt: timestamp('medal_due_at', { withTimezone: true, mode: 'string' }),
		medalCalculatedAt: timestamp('medal_calculated_at', { withTimezone: true, mode: 'string' }),
		medalCalculationVersion: integer('medal_calculation_version'),
		medalEligiblePbCount: integer('medal_eligible_pb_count').notNull().default(0),
		medalEvaluatedAt: timestamp('medal_evaluated_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		validationTimeAuthor: real('validation_time_author').notNull(),
		validationTimeGold: real('validation_time_gold').notNull(),
		validationTimeSilver: real('validation_time_silver').notNull(),
		validationTimeBronze: real('validation_time_bronze').notNull(),
		deleted: boolean().notNull(),
		publiclyVisible: boolean('publicly_visible').notNull().default(false),
		rtmSampleKey: doublePrecision('rtm_sample_key')
			.notNull()
			.default(sql`random()`),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull(), // workshop level created at
		updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull(), // workshop level updated at
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'level_item_id_level_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.workshopId],
			foreignColumns: [workshopItem.workshopId],
			name: 'level_item_workshop_item_fkey',
		}),
		foreignKey({
			columns: [table.authorId],
			foreignColumns: [user.steamId],
			name: 'level_item_author_fkey',
		}),
		index('IX_level_item_level').using('btree', table.idLevel.asc().nullsLast()),
		index('IX_level_item_workshop_deleted').using(
			'btree',
			table.workshopId.asc().nullsLast(),
			table.deleted.asc().nullsLast(),
		),
		index('IX_level_item_workshop_file_uid').using(
			'btree',
			table.workshopId.asc().nullsLast(),
			table.fileUid.asc().nullsLast(),
		),
		index('IX_level_item_workshop_level').using(
			'btree',
			table.workshopId.asc().nullsLast(),
			table.idLevel.asc().nullsLast(),
		),
		index('IX_level_item_author').using('btree', table.authorId.asc().nullsLast()),
		index('IX_level_item_level_updated_active')
			.using(
				'btree',
				table.idLevel.asc().nullsLast(),
				table.updatedAt.desc().nullsLast(),
				table.id.desc().nullsLast(),
			)
			.where(sql`${table.deleted} = false`),
		index('IX_level_item_author_created_active')
			.using(
				'btree',
				table.authorId.asc().nullsLast(),
				table.createdAt.desc().nullsLast(),
				table.id.desc().nullsLast(),
				table.idLevel.asc().nullsLast(),
			)
			.where(sql`${table.deleted} = false`),
		index('IX_level_item_name_search').using('gin', table.name.op('gin_trgm_ops')),
		index('IX_level_item_public_level_updated')
			.using(
				'btree',
				table.idLevel.asc().nullsLast(),
				table.updatedAt.desc().nullsLast(),
				table.id.desc().nullsLast(),
			)
			.where(sql`${table.publiclyVisible} = true`),
		index('IX_level_item_public_level_updated_active')
			.using(
				'btree',
				table.idLevel.asc().nullsLast(),
				table.updatedAt.desc().nullsLast(),
				table.id.desc().nullsLast(),
			)
			.where(sql`${table.publiclyVisible} = true AND ${table.deleted} = false`),
		index('IX_level_item_public_workshop')
			.using('btree', table.workshopId.asc().nullsLast(), table.id.asc().nullsLast())
			.where(sql`${table.publiclyVisible} = true`),
		index('IX_level_item_public_rtm_sample')
			.using('btree', table.rtmSampleKey.asc().nullsLast(), table.id.asc().nullsLast())
			.where(sql`${table.publiclyVisible} = true AND ${table.deleted} = false`),
		pgPolicy('graphql_select_visible_level_item', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.publiclyVisible} = true`,
		}),
	],
).enableRLS()

export const workshopItem = pgTable(
	'workshop_item',
	{
		workshopId: bigint('workshop_id', { mode: 'bigint' }).primaryKey(),
		authorId: bigint('author_id', { mode: 'bigint' }).notNull(),
		name: text().notNull(),
		imageUrl: text('image_url').notNull(),
		visibility: smallint().notNull().default(0),
		publiclyVisible: boolean('publicly_visible').notNull().default(false),
		fileSize: integer('file_size').notNull().default(0),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(), // workshop item created at
		updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(), // workshop item updated at
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date().toISOString()),
	},
	(table) => [
		foreignKey({
			columns: [table.authorId],
			foreignColumns: [user.steamId],
			name: 'workshop_item_author_fkey',
		}),
		index('IX_workshop_item_author').using('btree', table.authorId.asc().nullsLast()),
		index('IX_workshop_item_public')
			.using('btree', table.workshopId.asc().nullsLast())
			.where(sql`${table.publiclyVisible} = true`),
		pgPolicy('graphql_select_visible_workshop_item', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.publiclyVisible} = true`,
		}),
	],
).enableRLS()

export const levelMetadata = pgTable(
	'level_metadata',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity({
			name: 'level_metadata_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idLevel: integer('id_level').notNull(),
		amountCheckpoints: integer('amount_checkpoints').notNull(),
		amountFinishes: integer('amount_finishes').notNull(),
		amountBlocks: integer('amount_blocks').notNull(),
		typeGround: integer('type_ground').notNull(),
		typeSkybox: integer('type_skybox').notNull(),
		format: integer().notNull().default(0),
		blocks: jsonb().notNull(),
		environment: jsonb(),
		publiclyVisible: boolean('publicly_visible').notNull().default(false),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'level_metadata_id_level_fkey',
		}).onDelete('cascade'),
		index('IX_level_metadata_level').using('btree', table.idLevel.asc().nullsLast()),
		index('IX_level_metadata_public_level')
			.using('btree', table.idLevel.asc().nullsLast())
			.where(sql`${table.publiclyVisible} = true`),
		pgPolicy('graphql_select_visible_level_metadata', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.publiclyVisible} = true`,
		}),
	],
).enableRLS()

const levelPointDiagnosticColumns = () => ({
	complexityConfidence: real('complexity_confidence'),
	complexityScore: real('complexity_score'),
	fieldStrength: real('field_strength'),
	qualityScore: real('quality_score'),
	skillAlignment: real('skill_alignment'),
	skillConfidence: real('skill_confidence'),
	skillSampleSize: integer('skill_sample_size'),
	skillScore: real('skill_score'),
	skillSeparation: real('skill_separation'),
})

export const levelPoints = pgTable(
	'level_points',
	{
		idLevel: integer('id_level').primaryKey(),
		points: integer().notNull(),
		rating: real().notNull().default(DEFAULT_VOTE_RATING),
		lengthModifier: real('modifier_length').notNull().default(1.0),
		evidenceModifier: real('modifier_evidence').notNull().default(1.0),
		qualityModifier: real('modifier_quality').notNull().default(1.0),
		ratingModifier: real('modifier_rating').notNull().default(1.0),
		...levelPointDiagnosticColumns(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'level_points_level_fkey',
		}).onDelete('cascade'),
		index('IX_level_points_points_level').using(
			'btree',
			table.points.desc().nullsLast(),
			table.idLevel.asc().nullsLast(),
		),
		index('IX_level_points_rating_level').using(
			'btree',
			table.rating.desc().nullsLast(),
			table.idLevel.asc().nullsLast(),
		),
	],
)

export const levelPointsHistory = pgTable(
	'level_points_history',
	{
		id: integer().primaryKey().generatedByDefaultAsIdentity({
			name: 'level_points_history_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idLevel: integer('id_level').notNull(),
		points: integer().notNull(),
		rating: real().notNull().default(DEFAULT_VOTE_RATING),
		lengthModifier: real('modifier_length').notNull().default(1.0),
		evidenceModifier: real('modifier_evidence').notNull().default(1.0),
		qualityModifier: real('modifier_quality').notNull().default(1.0),
		ratingModifier: real('modifier_rating').notNull().default(1.0),
		...levelPointDiagnosticColumns(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'level_points_history_level_fkey',
		}).onDelete('cascade'),
		uniqueIndex('UQ_level_points_history_level').using(
			'btree',
			table.idLevel.asc().nullsLast(),
			table.dateCreated.desc().nullsLast(),
		),
	],
)

export const levelRequest = pgTable(
	'level_request',
	{
		id: integer().primaryKey().generatedByDefaultAsIdentity({
			name: 'requests_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		workshopId: bigint('workshop_id', { mode: 'bigint' }).notNull(),
		uid: text(),
		hash: text(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		unique('UQ_level_request_workshop_id').on(table.workshopId),
		index('IX_level_request_hash').using('btree', table.hash.asc().nullsLast()),
	],
)

export const personalBestGlobal = pgTable(
	'personal_best_global',
	{
		medal: smallint(),
		recordEligible: boolean('record_eligible').notNull().default(true),
		id: integer().primaryKey().generatedByDefaultAsIdentity({
			name: 'personal_bests_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idRecord: integer('id_record').notNull(),
		idUser: integer('id_user').notNull(),
		idLevel: integer('id_level').notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idRecord, table.recordEligible],
			foreignColumns: [record.id, record.recordEligible],
			name: 'personal_best_global_eligibility_fkey',
		})
			.onDelete('cascade')
			.onUpdate('cascade'),
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'personal_best_global_level_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idRecord],
			foreignColumns: [record.id],
			name: 'personal_bests_global_record_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'personal_bests_global_user_fkey',
		}).onDelete('cascade'),
		unique('UQ_personal_bests_user_level').on(table.idUser, table.idLevel),
		index('IX_personal_bests_level_user').using(
			'btree',
			table.idLevel.asc().nullsLast(),
			table.idUser.asc().nullsLast(),
		),
		index('IX_personal_bests_record').using('btree', table.idRecord.asc().nullsLast()),
		index('IX_personal_bests_date_created').using('btree', table.dateCreated.asc().nullsLast()),
		pgPolicy('record_eligibility', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.recordEligible}`,
		}),
	],
).enableRLS()

export const userPoints = pgTable(
	'user_points',
	{
		medalPhantom: integer('medal_phantom').default(0).notNull(),
		medalApex: integer('medal_apex').default(0).notNull(),
		medalExpert: integer('medal_expert').default(0).notNull(),
		medalAuthor: integer('medal_author').default(0).notNull(),
		medalGold: integer('medal_gold').default(0).notNull(),
		medalSilver: integer('medal_silver').default(0).notNull(),
		medalBronze: integer('medal_bronze').default(0).notNull(),
		medalNone: integer('medal_none').default(0).notNull(),
		idUser: integer('id_user').primaryKey(),
		points: integer().default(0).notNull(),
		totalPoints: integer('total_points').default(0).notNull(),
		rank: integer().default(-1).notNull(),
		worldRecords: integer('world_records').default(0).notNull(),
		personalBests: integer('personal_bests').default(0).notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'user_points_user_fkey',
		}).onDelete('cascade'),
		index('IX_user_points_rank_ranked')
			.using('btree', table.rank.asc().nullsLast(), table.idUser.asc().nullsLast())
			.where(sql`${table.rank} <> -1`),
		index('IX_user_points_points').using(
			'btree',
			table.points.desc().nullsLast(),
			table.idUser.asc().nullsLast(),
		),
		index('IX_user_points_total_points').using(
			'btree',
			table.totalPoints.desc().nullsLast(),
			table.idUser.asc().nullsLast(),
		),
		index('IX_user_points_world_records').using(
			'btree',
			table.worldRecords.desc().nullsLast(),
			table.idUser.asc().nullsLast(),
		),
	],
)

export const userPointContribution = pgTable(
	'user_point_contribution',
	{
		recordEligible: boolean('record_eligible').notNull().default(true),
		idUser: integer('id_user').notNull(),
		idLevel: integer('id_level').notNull(),
		idRecord: integer('id_record').notNull(),
		contributionRank: integer('contribution_rank').notNull(),
		levelPosition: integer('level_position').notNull(),
		levelPoints: integer('level_points').notNull(),
		levelDecayedPoints: real('level_decayed_points').notNull(),
		playerDecayedPoints: real('player_decayed_points').notNull(),
		dateCalculated: timestamp('date_calculated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		foreignKey({
			columns: [table.idRecord, table.recordEligible],
			foreignColumns: [record.id, record.recordEligible],
			name: 'user_point_contribution_eligibility_fkey',
		})
			.onDelete('cascade')
			.onUpdate('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'user_point_contribution_user_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'user_point_contribution_level_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idRecord],
			foreignColumns: [record.id],
			name: 'user_point_contribution_record_fkey',
		}).onDelete('cascade'),
		primaryKey({ columns: [table.idUser, table.idLevel] }),
		index('IX_user_point_contribution_user_contribution_rank').using(
			'btree',
			table.idUser.asc().nullsLast(),
			table.contributionRank.asc().nullsLast(),
		),
		index('IX_user_point_contribution_level').using('btree', table.idLevel.asc().nullsLast()),
		index('IX_user_point_contribution_record').using('btree', table.idRecord.asc().nullsLast()),
		index('IX_user_point_contribution_user_value_level').using(
			'btree',
			table.idUser.asc().nullsLast(),
			table.playerDecayedPoints.desc().nullsLast(),
			table.idLevel.asc().nullsLast(),
		),
		index('IX_user_point_contribution_player_value_record').using(
			'btree',
			table.playerDecayedPoints.desc().nullsLast(),
			table.idRecord.desc().nullsLast(),
		),
		index('IX_user_point_contribution_level_value_record').using(
			'btree',
			table.levelPoints.desc().nullsLast(),
			table.idRecord.desc().nullsLast(),
		),
		index('IX_user_point_contribution_user_level_value_record').using(
			'btree',
			table.idUser.asc().nullsLast(),
			table.levelPoints.desc().nullsLast(),
			table.idRecord.desc().nullsLast(),
		),
		index('IX_user_point_contribution_user_wr_value_level')
			.using(
				'btree',
				table.idUser.asc().nullsLast(),
				table.playerDecayedPoints.desc().nullsLast(),
				table.idLevel.asc().nullsLast(),
			)
			.where(sql`${table.levelPosition} = 1`),
		pgPolicy('record_eligibility', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.recordEligible}`,
		}),
	],
).enableRLS()

export const userPointsHistory = pgTable(
	'user_points_history',
	{
		id: integer().primaryKey().generatedByDefaultAsIdentity({
			name: 'user_points_history_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idUser: integer('id_user').notNull(),
		points: integer().notNull(),
		totalPoints: integer('total_points').default(0).notNull(),
		rank: integer().default(-1).notNull(),
		worldRecords: integer('world_records').default(0).notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'user_points_history_user_fkey',
		}).onDelete('cascade'),
		uniqueIndex('UQ_user_points_history_user').using(
			'btree',
			table.idUser.asc().nullsLast(),
			table.dateCreated.desc().nullsLast(),
		),
	],
)

export const pointsHistoryPruneState = zcPrivate.table(
	'points_history_prune_state',
	{
		history: text().primaryKey(),
		weekStart: timestamp('week_start', { withTimezone: true, mode: 'string' }).notNull(),
		budgetDate: date('budget_date', { mode: 'string' }).notNull(),
		deletedToday: integer('deleted_today').notNull().default(0),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date().toISOString()),
	},
	(table) => [
		check(
			'CK_points_history_prune_state_history',
			sql`${table.history} IN ('level_points_history', 'user_points_history')`,
		),
		check('CK_points_history_prune_state_deleted_today', sql`${table.deletedToday} >= 0`),
	],
)

export const auth = pgTable(
	'auth',
	{
		id: integer().primaryKey().generatedByDefaultAsIdentity({
			name: 'auth_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idUser: integer('id_user'),
		accessToken: text('access_token'),
		accessTokenExpiry: bigint('access_token_expiry', { mode: 'bigint' }),
		refreshToken: text('refresh_token'),
		refreshTokenHash: text('refresh_token_hash'),
		refreshTokenExpiry: bigint('refresh_token_expiry', { mode: 'bigint' }),
		type: integer(),
		provider: varchar().notNull().default('invalid'),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'auth_user_foreign',
		}).onDelete('cascade'),
		index('IX_auth_user').using('btree', table.idUser.asc().nullsLast()),
		uniqueIndex('UQ_auth_refresh_token_hash')
			.on(table.refreshTokenHash)
			.where(sql`${table.refreshTokenHash} IS NOT NULL`),
	],
)

export const record = pgTable(
	'record',
	{
		recordEligible: boolean('record_eligible').notNull().default(true),
		id: integer().primaryKey().generatedByDefaultAsIdentity({
			name: 'records_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idUser: integer('id_user').notNull(),
		time: real().notNull(),
		gameVersion: varchar('game_version', { length: 255 }).notNull(),
		idLevel: integer('id_level').notNull(),
		modVersion: varchar('mod_version', { length: 255 }).notNull(),
		splits: real().array(),
		speeds: real().array(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		unique('record_eligibility_identity').on(table.id, table.recordEligible),
		index('records_eligible_id')
			.using('btree', table.id)
			.where(sql`${table.recordEligible}`),
		index('records_eligible_date_level')
			.using('btree', table.dateCreated.desc().nullsLast(), table.idLevel)
			.where(sql`${table.recordEligible}`),
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'record_level_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'records_user_foreign',
		}).onDelete('cascade'),
		index('IX_records_level_id').on(table.idLevel, table.id),
		index('IX_records_level_time_id').using(
			'btree',
			table.idLevel.asc().nullsLast(),
			table.time.asc().nullsLast(),
			table.id.asc().nullsLast(),
		),
		index('IX_records_level_date_created_id').using(
			'btree',
			table.idLevel.asc().nullsLast(),
			table.dateCreated.desc().nullsLast(),
			table.id.desc().nullsLast(),
			table.modVersion.asc().nullsLast(),
		),
		index('IX_records_user_date_created_id').using(
			'btree',
			table.idUser.asc().nullsLast(),
			table.dateCreated.desc().nullsLast(),
			table.id.desc().nullsLast(),
			table.modVersion.asc().nullsLast(),
		),
		index('IX_records_date_created_id').using(
			'btree',
			table.dateCreated.desc().nullsLast(),
			table.id.desc().nullsLast(),
			table.idLevel.asc().nullsLast(),
			table.modVersion.asc().nullsLast(),
		),
		index('IX_records_hot_levels_date_level').using(
			'btree',
			table.dateCreated.desc().nullsLast(),
			table.idLevel.asc().nullsLast(),
		),
		pgPolicy('record_eligibility', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.recordEligible}`,
		}),
	],
)

/** Weekly/monthly featured-track competitions. Type 0 = weekly, 1 = monthly. */
export const trackTournament = pgTable(
	'track_tournament',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity({
			name: 'track_tournament_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		type: integer().notNull(),
		slug: text().notNull(),
		idLevel: integer('id_level').notNull(),
		startAt: timestamp('start_at', { withTimezone: true, mode: 'string' }).notNull(),
		endAt: timestamp('end_at', { withTimezone: true, mode: 'string' }).notNull(),
		finalizedAt: timestamp('finalized_at', { withTimezone: true, mode: 'string' }),
		overallCompetitive: boolean('overall_competitive'),
		pointsVersion: integer('points_version').notNull().default(1),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'track_tournament_level_fkey',
		}),
		check('CK_track_tournament_type', sql`${table.type} IN (0, 1, 2)`),
		check('CK_track_tournament_period', sql`${table.endAt} > ${table.startAt}`),
		check('CK_track_tournament_points_version', sql`${table.pointsVersion} = 1`),
		check(
			'track_tournament_completed_competitive',
			sql`${table.finalizedAt} IS NULL OR ${table.overallCompetitive} IS NOT NULL`,
		),
		index('track_tournament_overall_eligible')
			.on(table.type, table.endAt.desc(), table.id.desc())
			.where(sql`${table.finalizedAt} IS NOT NULL AND ${table.overallCompetitive}`),
		unique('UQ_track_tournament_type_level').on(table.type, table.idLevel),
		unique('UQ_track_tournament_type_start').on(table.type, table.startAt),
		unique('UQ_track_tournament_type_slug').on(table.type, table.slug),
		index('IX_track_tournament_type_id').using(
			'btree',
			table.type.asc().nullsLast(),
			table.id.desc().nullsFirst(),
		),
		index('IX_track_tournament_level_period').using(
			'btree',
			table.idLevel.asc().nullsLast(),
			table.startAt.asc().nullsLast(),
			table.endAt.asc().nullsLast(),
		),
		pgPolicy('graphql_select_visible_track_tournament', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`EXISTS (
				SELECT 1 FROM public.level AS graphql_visible_level
				WHERE graphql_visible_level.id = ${table.idLevel}
					AND graphql_visible_level.publicly_visible = true
			)`,
		}),
	],
).enableRLS()

export const trackTournamentOverallPeriod = pgTable(
	'track_tournament_overall_period',
	{
		type: integer().notNull(),
		eligibleEventCount: integer('eligible_event_count').notNull(),
		periodStart: timestamp('period_start', { withTimezone: true, mode: 'string' }).notNull(),
		periodEnd: timestamp('period_end', { withTimezone: true, mode: 'string' }).notNull(),
		lastUpdatedAt: timestamp('last_updated_at', {
			withTimezone: true,
			mode: 'string',
		}).notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.type, table.periodStart] }),
		check('track_tournament_overall_period_type_check', sql`${table.type} IN (0,1,2)`),
		check(
			'track_tournament_overall_period_eligible_event_count_check',
			sql`${table.eligibleEventCount} >= 0`,
		),
		pgPolicy('graphql_select_overall_period', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`true`,
		}),
	],
).enableRLS()

export const trackTournamentOverallStanding = pgTable(
	'track_tournament_overall_standing',
	{
		type: integer().notNull(),
		periodStart: timestamp('period_start', { withTimezone: true, mode: 'string' }).notNull(),
		idUser: integer('id_user').notNull(),
		totalPoints: integer('total_points').notNull(),
		eventsPlayed: integer('events_played').notNull(),
		rank: integer().notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.type, table.periodStart, table.idUser] }),
		foreignKey({
			columns: [table.type, table.periodStart],
			foreignColumns: [
				trackTournamentOverallPeriod.type,
				trackTournamentOverallPeriod.periodStart,
			],
			name: 'track_tournament_overall_standing_type_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'track_tournament_overall_standing_user_fkey',
		}).onDelete('cascade'),
		check('track_tournament_overall_standing_total_points_check', sql`${table.totalPoints}>0`),
		check(
			'track_tournament_overall_standing_events_played_check',
			sql`${table.eventsPlayed}>0`,
		),
		check('track_tournament_overall_standing_rank_check', sql`${table.rank}>0`),
		index('track_tournament_overall_order').on(
			table.type,
			table.periodStart,
			table.totalPoints.desc(),
			table.idUser,
		),
		pgPolicy('graphql_select_overall_standing', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`true`,
		}),
	],
).enableRLS()

/** Private prepared game-server payload for a weekly or monthly tournament level. */
export const trackTournamentLobbyAsset = zcPrivate.table(
	'track_tournament_lobby_asset',
	{
		idTournament: integer('id_tournament').primaryKey(),
		workshopId: bigint('workshop_id', { mode: 'bigint' }).notNull(),
		fileUid: text('file_uid').notNull(),
		levelName: text('level_name').notNull(),
		author: text().notNull(),
		collaborators: text().notNull().default(''),
		overrideAuthorName: text('override_author_name').notNull().default(''),
		objectKey: text('object_key').notNull(),
		contentSha256: text('content_sha256').notNull(),
		byteSize: integer('byte_size').notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date().toISOString()),
	},
	(table) => [
		foreignKey({
			columns: [table.idTournament],
			foreignColumns: [trackTournament.id],
			name: 'track_tournament_lobby_asset_tournament_fkey',
		}).onDelete('cascade'),
		check('CK_track_tournament_lobby_asset_byte_size', sql`${table.byteSize} > 0`),
		unique('UQ_track_tournament_lobby_asset_object_key').on(table.objectKey),
	],
)

/** Private durable join identifier for an automatically managed Zeepkist room. */
export const managedLobby = zcPrivate.table('managed_lobby', {
	key: text().primaryKey(),
	joinId: text('join_id').notNull(),
	dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
	dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date().toISOString()),
})

/** Best submitted record for one user during one featured-track competition. */
export const trackTournamentResult = pgTable(
	'track_tournament_result',
	{
		idTournament: integer('id_tournament').notNull(),
		idUser: integer('id_user').notNull(),
		idRecord: integer('id_record').notNull(),
		time: real().notNull(),
		rank: integer().notNull(),
		points: integer().notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		primaryKey({ columns: [table.idTournament, table.idUser] }),
		foreignKey({
			columns: [table.idTournament],
			foreignColumns: [trackTournament.id],
			name: 'track_tournament_result_tournament_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'track_tournament_result_user_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idRecord],
			foreignColumns: [record.id],
			name: 'track_tournament_result_record_fkey',
		}),
		check('CK_track_tournament_result_rank', sql`${table.rank} > 0`),
		check(
			'CK_track_tournament_result_points',
			sql`${table.points} >= 2 AND MOD(${table.points}, 2) = 0`,
		),
		index('IX_track_tournament_result_tournament_rank').using(
			'btree',
			table.idTournament.asc().nullsLast(),
			table.rank.asc().nullsLast(),
			table.time.asc().nullsLast(),
			table.idRecord.asc().nullsLast(),
		),
		index('IX_track_tournament_result_record').using('btree', table.idRecord.asc().nullsLast()),
		pgPolicy('graphql_select_visible_track_tournament_result', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`EXISTS (SELECT 1 FROM public.track_tournament t JOIN public.level l ON l.id = t.id_level WHERE t.id = ${table.idTournament} AND l.publicly_visible AND (t.finalized_at IS NOT NULL OR zc_private.record_is_eligible(${table.idRecord})))`,
		}),
	],
).enableRLS()

export const recordMedia = pgTable(
	'record_media',
	{
		recordEligible: boolean('record_eligible').notNull().default(true),
		idRecord: integer('id_record').primaryKey(),
		ghostUrl: text('ghost_url'),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idRecord, table.recordEligible],
			foreignColumns: [record.id, record.recordEligible],
			name: 'record_media_eligibility_fkey',
		})
			.onDelete('cascade')
			.onUpdate('cascade'),
		foreignKey({
			columns: [table.idRecord],
			foreignColumns: [record.id],
			name: 'media_record_fkey',
		}).onDelete('cascade'),
		pgPolicy('record_eligibility', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.recordEligible}`,
		}),
	],
).enableRLS()

export const recordStatistic = pgTable(
	'record_statistic',
	{
		recordEligible: boolean('record_eligible').notNull().default(true),
		idRecord: integer('id_record').primaryKey(),
		ghostVersion: integer('ghost_version'),
		hasInputData: boolean('has_input_data'),
		hasAirData: boolean('has_air_data'),
		hasWheelData: boolean('has_wheel_data'),
		hasSlipData: boolean('has_slip_data'),
		hasStateData: boolean('has_state_data'),
		hasSurfaceData: boolean('has_surface_data'),
		hasVelocityData: boolean('has_velocity_data'),
		hasRagdollData: boolean('has_ragdoll_data'),
		timeAnyDriverInput: real('time_any_driver_input'),
		driverInputTransitionCount: integer('driver_input_transition_count'),
		frameCount: integer('frame_count'),
		time: real(),
		distance: real(),
		distanceInAir: real('distance_in_air'),
		distanceOnGround: real('distance_on_ground'),
		distanceOn1Wheel: real('distance_on_1_wheel'),
		distanceOn2Wheels: real('distance_on_2_wheels'),
		distanceOn3Wheels: real('distance_on_3_wheels'),
		distanceOn4Wheels: real('distance_on_4_wheels'),
		timeInAir: real('time_in_air'),
		timeOnGround: real('time_on_ground'),
		timeOn1Wheel: real('time_on_1_wheel'),
		timeOn2Wheels: real('time_on_2_wheels'),
		timeOn3Wheels: real('time_on_3_wheels'),
		timeOn4Wheels: real('time_on_4_wheels'),
		averageSpeed: real('average_speed'),
		maxSpeed: real('max_speed'),
		armsUpCount: integer('arms_up_count'),
		armsUpTime: real('arms_up_time'),
		brakeCount: integer('brake_count'),
		brakeTime: real('brake_time'),
		turnLeftCount: integer('turn_left_count'),
		turnLeftTime: real('turn_left_time'),
		turnRightCount: integer('turn_right_count'),
		turnRightTime: real('turn_right_time'),
		hornCount: integer('horn_count'),
		hornTime: real('horn_time'),
		distanceSlipping: real('distance_slipping'),
		distanceParaglider: real('distance_paraglider'),
		distanceOffroadWheels: real('distance_offroad_wheels'),
		distanceSoapWheels: real('distance_soap_wheels'),
		distanceOnMonorail: real('distance_on_monorail'),
		distanceParked: real('distance_parked'),
		distanceRagdoll: real('distance_ragdoll'),
		timeSlipping: real('time_slipping'),
		timeParaglider: real('time_paraglider'),
		timeOffroadWheels: real('time_offroad_wheels'),
		timeSoapWheels: real('time_soap_wheels'),
		timeOnMonorail: real('time_on_monorail'),
		timeParked: real('time_parked'),
		deviceType: integer('device_type'),
		percentFirstPerson: numeric('percent_first_person', { precision: 5, scale: 4 }),
		timeRagdoll: real('time_ragdoll'),
		distanceOnUnknown: real('distance_on_unknown'),
		timeOnUnknown: real('time_on_unknown'),
		distanceOnTarmac: real('distance_on_tarmac'),
		distanceOnGrass: real('distance_on_grass'),
		distanceOnSand: real('distance_on_sand'),
		distanceOnIce1: real('distance_on_ice1'),
		distanceOnIce2: real('distance_on_ice2'),
		distanceOnIce3: real('distance_on_ice3'),
		distanceOnSoap: real('distance_on_soap'),
		distanceOnWood: real('distance_on_wood'),
		distanceOnMud: real('distance_on_mud'),
		timeOnTarmac: real('time_on_tarmac'),
		timeOnGrass: real('time_on_grass'),
		timeOnSand: real('time_on_sand'),
		timeOnIce1: real('time_on_ice1'),
		timeOnIce2: real('time_on_ice2'),
		timeOnIce3: real('time_on_ice3'),
		timeOnSoap: real('time_on_soap'),
		timeOnWood: real('time_on_wood'),
		timeOnMud: real('time_on_mud'),
		averageVelocity: real('average_velocity'),
		maxVelocity: real('max_velocity'),
		averageAngularVelocity: real('average_angular_velocity'),
		maxAngularVelocity: real('max_angular_velocity'),
		averageGforce: real('average_gforce'),
		maxGforce: real('max_gforce'),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idRecord, table.recordEligible],
			foreignColumns: [record.id, record.recordEligible],
			name: 'record_statistic_eligibility_fkey',
		})
			.onDelete('cascade')
			.onUpdate('cascade'),
		// Diesel SQL adds INCLUDE(distance); retained Drizzle API cannot express INCLUDE.
		index('record_statistics_eligible_distance')
			.using('btree', table.idRecord)
			.where(sql`${table.recordEligible}`),
		foreignKey({
			columns: [table.idRecord],
			foreignColumns: [record.id],
			name: 'record_statistic_record_fkey',
		}).onDelete('cascade'),
		pgPolicy('record_eligibility', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.recordEligible}`,
		}),
	],
).enableRLS()

export const user = pgTable(
	'user',
	{
		id: integer().primaryKey().generatedByDefaultAsIdentity({
			name: 'users_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		steamName: varchar('steam_name', { length: 255 }),
		colour: text().default('ffffffff').notNull(),
		role: text().default('user').notNull(),
		banned: boolean().default(false).notNull(),
		deleted: boolean().default(false).notNull(),
		steamId: bigint('steam_id', { mode: 'bigint' }),
		discordId: bigint('discord_id', { mode: 'bigint' }),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		unique('UQ_user_steam_id').on(table.steamId),
		check('CK_user_colour', sql`${table.colour} ~ '^[0-9a-f]{8}$'`),
		check('CK_user_role', sql`${table.role} IN ('user', 'admin')`),
		uniqueIndex('UQ_user_discord_id')
			.on(table.discordId)
			.where(sql`${table.discordId} > 0`),
		index('IX_user_steam_name_search').using('gin', table.steamName.op('gin_trgm_ops')),
		pgPolicy('visible_players', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`NOT ${table.banned}`,
		}),
	],
).enableRLS()

export const privacyAction = zcPrivate.table('privacy_action', {
	id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity(),
	idUser: integer('id_user')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	actor: bigint({ mode: 'bigint' }).notNull(),
	action: text().notNull(),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
		.notNull()
		.default(sql`clock_timestamp()`),
})

export const privacyGhost = zcPrivate.table('privacy_ghost', {
	idRecord: integer('id_record')
		.primaryKey()
		.references(() => record.id, { onDelete: 'cascade' }),
	originalKey: text('original_key').notNull(),
	replacementKey: text('replacement_key'),
	status: text().notNull().default('pending'),
	attempts: integer().notNull().default(0),
	availableAt: timestamp('available_at', { withTimezone: true, mode: 'string' })
		.notNull()
		.default(sql`clock_timestamp()`),
})

export const lobbyStats = pgTable(
	'lobby_stats',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity({
			name: 'lobby_stats_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			cache: 100,
		}),
		players: integer().notNull(),
		rooms: integer().notNull(),
		playersInRooms: integer('players_in_rooms').notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date().toISOString()),
	},
	(table) => [
		check('CK_lobby_stats_players_nonnegative', sql`${table.players} >= 0`),
		check('CK_lobby_stats_rooms_nonnegative', sql`${table.rooms} >= 0`),
		check('CK_lobby_stats_players_in_rooms_nonnegative', sql`${table.playersInRooms} >= 0`),
		index('IX_lobby_stats_date_created_id').using(
			'btree',
			table.dateCreated.desc().nullsLast(),
			table.id.desc().nullsLast(),
		),
		pgPolicy('graphql_select_lobby_stats', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`true`,
		}),
	],
).enableRLS()

export const lobby = pgTable(
	'lobby',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity({
			name: 'lobby_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			cache: 100,
		}),
		currentLevelUid: text('current_level_uid'),
		levelName: text('level_name'),
		levelAuthor: text('level_author'),
		levelWorkshopId: bigint('level_workshop_id', { mode: 'bigint' }),
		levelAuthorSteamId: bigint('level_author_steam_id', { mode: 'bigint' }),
		roundTime: doublePrecision('round_time'),
		gameState: integer('game_state'),
		levelsPlayed: bigint('levels_played', { mode: 'bigint' }).notNull().default(0n),
		masterId: text('master_id').notNull(),
		roomName: text('room_name').notNull(),
		hostId: bigint('host_id', { mode: 'bigint' }).notNull(),
		players: integer().notNull(),
		playerLimit: integer('player_limit').notNull(),
		isPublic: boolean('is_public').notNull(),
		peakPlayers: integer('peak_players').notNull(),
		peakTime: timestamp('peak_time', { withTimezone: true, mode: 'string' }).notNull(),
		firstSeen: timestamp('first_seen', { withTimezone: true, mode: 'string' }).notNull(),
		lastSeen: timestamp('last_seen', { withTimezone: true, mode: 'string' }).notNull(),
		closedAt: timestamp('closed_at', { withTimezone: true, mode: 'string' }),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date().toISOString()),
	},
	(table) => [
		foreignKey({
			columns: [table.hostId],
			foreignColumns: [user.steamId],
			name: 'lobby_host_fkey',
		}),
		foreignKey({
			columns: [table.id, table.currentLevelUid, table.levelWorkshopId],
			foreignColumns: [lobbyLevel.lobbyId, lobbyLevel.levelUid, lobbyLevel.workshopId],
			name: 'lobby_current_level_fkey',
		}),
		unique('UQ_lobby_master_id').on(table.masterId),
		check('CK_lobby_players_nonnegative', sql`${table.players} >= 0`),
		check('CK_lobby_player_limit_nonnegative', sql`${table.playerLimit} >= 0`),
		check('CK_lobby_peak_players_nonnegative', sql`${table.peakPlayers} >= 0`),
		check('CK_lobby_peak_players_current', sql`${table.peakPlayers} >= ${table.players}`),
		index('IX_lobby_host').using('btree', table.hostId.asc().nullsLast()),
		index('IX_lobby_closed_last_seen').using(
			'btree',
			table.closedAt.asc().nullsFirst(),
			table.lastSeen.desc().nullsLast(),
		),
		index('IX_lobby_first_seen_id').using(
			'btree',
			table.firstSeen.desc().nullsLast(),
			table.id.desc().nullsLast(),
		),
		pgPolicy('graphql_select_lobby', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`true`,
		}),
	],
).enableRLS()

export const lobbyLevel = pgTable(
	'lobby_level',
	{
		lobbyId: bigint('lobby_id', { mode: 'bigint' })
			.notNull()
			.references((): AnyPgColumn => lobby.id, { onDelete: 'cascade' }),
		levelUid: text('level_uid').notNull(),
		workshopId: bigint('workshop_id', { mode: 'bigint' }).notNull(),
		levelItemId: integer('level_item_id').references(() => levelItem.id, {
			onDelete: 'set null',
		}),
		scanRequestedAt: timestamp('scan_requested_at', { withTimezone: true, mode: 'string' }),
	},
	(table) => [
		primaryKey({ columns: [table.lobbyId, table.levelUid, table.workshopId] }),
		check('lobby_level_workshop_id_check', sql`${table.workshopId} >= 0`),
		index('lobby_level_level_item_id').on(table.levelItemId),
		index('lobby_level_pending_workshop')
			.on(table.workshopId, table.scanRequestedAt)
			.where(sql`${table.levelItemId} IS NULL AND ${table.workshopId} > 0`),
	],
)

export const lobbyHistory = pgTable(
	'lobby_history',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity({
			name: 'lobby_history_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			cache: 100,
		}),
		lobbyId: bigint('lobby_id', { mode: 'bigint' }).notNull(),
		hostId: bigint('host_id', { mode: 'bigint' }).notNull(),
		changeType: text('change_type').notNull(),
		roomName: text('room_name').notNull(),
		players: integer().notNull(),
		playerLimit: integer('player_limit').notNull(),
		isPublic: boolean('is_public').notNull(),
		observedAt: timestamp('observed_at', { withTimezone: true, mode: 'string' }).notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		foreignKey({
			columns: [table.lobbyId],
			foreignColumns: [lobby.id],
			name: 'lobby_history_lobby_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.hostId],
			foreignColumns: [user.steamId],
			name: 'lobby_history_host_fkey',
		}),
		check(
			'CK_lobby_history_change_type',
			sql`${table.changeType} IN ('opened', 'updated', 'closed', 'reopened')`,
		),
		check('CK_lobby_history_players_nonnegative', sql`${table.players} >= 0`),
		check('CK_lobby_history_player_limit_nonnegative', sql`${table.playerLimit} >= 0`),
		index('IX_lobby_history_lobby_id').using(
			'btree',
			table.lobbyId.asc().nullsLast(),
			table.id.desc().nullsLast(),
		),
		index('IX_lobby_history_host').using('btree', table.hostId.asc().nullsLast()),
		index('IX_lobby_history_observed_id').using(
			'btree',
			table.observedAt.desc().nullsLast(),
			table.id.desc().nullsLast(),
		),
		pgPolicy('graphql_select_lobby_history', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`true`,
		}),
	],
).enableRLS()

export const playerSkillAggregate = pgTable(
	'player_skill_aggregate',
	{
		idUser: integer('id_user').primaryKey(),
		placementSum: doublePrecision('placement_sum').notNull(),
		eligibleLevelCount: integer('eligible_level_count').notNull(),
		skill: real().notNull(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'player_skill_aggregate_user_fkey',
		}).onDelete('cascade'),
		index('IX_player_skill_aggregate_skill_user').using(
			'btree',
			table.skill.desc().nullsLast(),
			table.idUser.asc().nullsLast(),
		),
	],
)

export const version = pgTable('version', {
	id: integer().primaryKey().generatedAlwaysAsIdentity({
		name: 'versions_id_seq',
		startWith: 1,
		increment: 1,
		minValue: 1,
		maxValue: 2147483647,
		cache: 1,
	}),
	minimum: text(),
	latest: text(),
	dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
	dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(() =>
		new Date().toISOString(),
	),
})

export const favourite = pgTable(
	'favourite',
	{
		idUser: integer('id_user').notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
		idLevel: integer('id_level').notNull(),
	},
	(table) => [
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'favorite_level_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'favorites_user_foreign',
		}).onDelete('cascade'),
		primaryKey({ columns: [table.idUser, table.idLevel] }),
		index('IX_favorites_level').using('btree', table.idLevel.asc().nullsLast()),
	],
)

export const vote = pgTable(
	'vote',
	{
		idUser: integer('id_user').notNull(),
		idLevel: integer('id_level').notNull(),
		value: integer().notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'vote_id_level_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'vote_id_user_fkey',
		}).onDelete('cascade'),
		index('IX_vote_level').using('btree', table.idLevel.asc().nullsLast()),
		index('IX_vote_date_created').using('btree', table.dateCreated.desc().nullsLast()),
		primaryKey({ columns: [table.idUser, table.idLevel] }),
	],
)

export const statistics = pgTable(
	'statistics',
	{
		singleton: boolean().primaryKey().default(true),
		semanticsVersion: integer('semantics_version').notNull(),
		records: bigint('records', { mode: 'bigint' }).notNull(),
		recordsToday: bigint('records_today', { mode: 'bigint' }).notNull(),
		recordsMonth: bigint('records_month', { mode: 'bigint' }).notNull(),
		personalBests: bigint('personal_bests', { mode: 'bigint' }).notNull(),
		personalBestsToday: bigint('personal_bests_today', { mode: 'bigint' }).notNull(),
		personalBestsMonth: bigint('personal_bests_month', { mode: 'bigint' }).notNull(),
		worldRecords: bigint('world_records', { mode: 'bigint' }).notNull(),
		worldRecordsToday: bigint('world_records_today', { mode: 'bigint' }).notNull(),
		worldRecordsMonth: bigint('world_records_month', { mode: 'bigint' }).notNull(),
		levels: bigint('levels', { mode: 'bigint' }).notNull(),
		levelsToday: bigint('levels_today', { mode: 'bigint' }).notNull(),
		levelsMonth: bigint('levels_month', { mode: 'bigint' }).notNull(),
		votes: bigint('votes', { mode: 'bigint' }).notNull(),
		votesToday: bigint('votes_today', { mode: 'bigint' }).notNull(),
		votesMonth: bigint('votes_month', { mode: 'bigint' }).notNull(),
		players: bigint('players', { mode: 'bigint' }).notNull(),
		rankedPlayers: bigint('ranked_players', { mode: 'bigint' }).notNull(),
		activePlayersToday: bigint('active_players_today', { mode: 'bigint' }).notNull(),
		activePlayersMonth: bigint('active_players_month', { mode: 'bigint' }).notNull(),
		asOf: timestamp('as_of', { withTimezone: true, mode: 'string' }).notNull(),
		dayStart: timestamp('day_start', { withTimezone: true, mode: 'string' }).notNull(),
		monthStart: timestamp('month_start', { withTimezone: true, mode: 'string' }).notNull(),
		timeZone: text('time_zone').notNull(),
		recordsYesterday: bigint('records_yesterday', { mode: 'bigint' }).notNull(),
		recordsLastMonth: bigint('records_last_month', { mode: 'bigint' }).notNull(),
		personalBestsYesterday: bigint('personal_bests_yesterday', { mode: 'bigint' }).notNull(),
		personalBestsLastMonth: bigint('personal_bests_last_month', { mode: 'bigint' }).notNull(),
		worldRecordsYesterday: bigint('world_records_yesterday', { mode: 'bigint' }).notNull(),
		worldRecordsLastMonth: bigint('world_records_last_month', { mode: 'bigint' }).notNull(),
		levelsYesterday: bigint('levels_yesterday', { mode: 'bigint' }).notNull(),
		levelsLastMonth: bigint('levels_last_month', { mode: 'bigint' }).notNull(),
		votesYesterday: bigint('votes_yesterday', { mode: 'bigint' }).notNull(),
		votesLastMonth: bigint('votes_last_month', { mode: 'bigint' }).notNull(),
		activePlayersYesterday: bigint('active_players_yesterday', { mode: 'bigint' }).notNull(),
		activePlayersLastMonth: bigint('active_players_last_month', { mode: 'bigint' }).notNull(),
		yesterdayStart: timestamp('yesterday_start', {
			withTimezone: true,
			mode: 'string',
		}).notNull(),
		lastMonthStart: timestamp('last_month_start', {
			withTimezone: true,
			mode: 'string',
		}).notNull(),
	},
	(table) => [check('statistics_singleton_check', sql`${table.singleton}`)],
)

export const recordHistoryFact = zcPrivate
	.table(
		'record_history_fact',
		{
			id: integer('id').notNull().primaryKey(),
			time: real('time').notNull(),
			dateCreated: timestamp('date_created', {
				withTimezone: true,
				mode: 'string',
			}).notNull(),
			levelId: integer('level_id').notNull(),
			userId: integer('user_id').notNull(),
			levelPosition: integer('level_position'),
			contributionRank: integer('contribution_rank'),
			levelPoints: integer('level_points'),
			levelDecayedPoints: real('level_decayed_points'),
			playerDecayedPoints: real('player_decayed_points'),
			isPersonalBest: boolean('is_personal_best').notNull(),
			isWorldRecord: boolean('is_world_record').notNull(),
			hasContribution: boolean('has_contribution').notNull(),
			recordEligible: boolean('record_eligible').notNull(),
		},
		(table) => [
			index('history_fact_latest').on(
				table.dateCreated.desc().nullsFirst(),
				table.id.desc().nullsFirst(),
			),
			index('history_fact_user_latest').on(
				table.userId,
				table.dateCreated.desc().nullsFirst(),
				table.id.desc().nullsFirst(),
			),
			index('history_fact_level_latest')
				.on(table.levelId, table.id.desc().nullsFirst())
				.where(sql`${table.isPersonalBest} OR ${table.isWorldRecord}`),
			index('history_fact_level_user_latest')
				.on(table.levelId, table.userId, table.id.desc().nullsFirst())
				.where(sql`${table.isPersonalBest}`),
			index('history_fact_player_decayed_points')
				.on(
					table.playerDecayedPoints.desc().nullsFirst(),
					table.dateCreated.desc().nullsFirst(),
					table.id.desc().nullsFirst(),
				)
				.where(sql`${table.hasContribution}`),
			index('history_fact_user_player_decayed_points')
				.on(
					table.userId,
					table.playerDecayedPoints.desc().nullsFirst(),
					table.dateCreated.desc().nullsFirst(),
					table.id.desc().nullsFirst(),
				)
				.where(sql`${table.hasContribution}`),
			index('history_fact_level_points')
				.on(
					table.levelPoints.desc().nullsFirst(),
					table.dateCreated.desc().nullsFirst(),
					table.id.desc().nullsFirst(),
				)
				.where(sql`${table.hasContribution}`),
			index('history_fact_user_level_points')
				.on(
					table.userId,
					table.levelPoints.desc().nullsFirst(),
					table.dateCreated.desc().nullsFirst(),
					table.id.desc().nullsFirst(),
				)
				.where(sql`${table.hasContribution}`),
			index('history_fact_is_personal_best')
				.on(table.dateCreated.desc().nullsFirst(), table.id.desc().nullsFirst())
				.where(sql`${table.isPersonalBest}`),
			index('history_fact_user_is_personal_best')
				.on(
					table.userId,
					table.dateCreated.desc().nullsFirst(),
					table.id.desc().nullsFirst(),
				)
				.where(sql`${table.isPersonalBest}`),
			index('history_fact_is_world_record')
				.on(table.dateCreated.desc().nullsFirst(), table.id.desc().nullsFirst())
				.where(sql`${table.isWorldRecord}`),
			index('history_fact_user_is_world_record')
				.on(
					table.userId,
					table.dateCreated.desc().nullsFirst(),
					table.id.desc().nullsFirst(),
				)
				.where(sql`${table.isWorldRecord}`),
			foreignKey({
				columns: [table.id],
				foreignColumns: [record.id],
				name: 'record_history_fact_id_fkey',
			}).onDelete('cascade'),
			foreignKey({
				columns: [table.id, table.recordEligible],
				foreignColumns: [record.id, record.recordEligible],
				name: 'record_history_fact_id_record_eligible_fkey',
			})
				.onDelete('cascade')
				.onUpdate('cascade'),
			pgPolicy('record_eligibility', {
				for: 'select',
				to: zeepCentraalGraphqlRole,
				using: sql`${table.recordEligible}`,
			}),
		],
	)
	.enableRLS()

export const worldRecordGlobal = pgTable(
	'world_record_global',
	{
		recordEligible: boolean('record_eligible').notNull().default(true),
		id: integer().primaryKey().generatedByDefaultAsIdentity({
			name: 'world_records_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idRecord: integer('id_record').notNull(),
		idLevel: integer('id_level').notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
		idUser: integer('id_user').notNull(),
	},
	(table) => [
		foreignKey({
			columns: [table.idRecord, table.recordEligible],
			foreignColumns: [record.id, record.recordEligible],
			name: 'world_record_global_eligibility_fkey',
		})
			.onDelete('cascade')
			.onUpdate('cascade'),
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'world_record_global_level_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idRecord],
			foreignColumns: [record.id],
			name: 'world_records_global_record_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'world_records_global_user_fkey',
		}).onDelete('cascade'),
		unique('UQ_world_records_level').on(table.idLevel),
		index('IX_world_records_record').using('btree', table.idRecord.asc().nullsLast()),
		index('IX_world_records_user').using('btree', table.idUser.asc().nullsLast()),
		index('IX_world_records_date_created').using('btree', table.dateCreated.asc().nullsLast()),
		index('IX_world_records_user_level_record').using(
			'btree',
			table.idUser.asc().nullsLast(),
			table.idLevel.asc().nullsLast(),
			table.idRecord.asc().nullsLast(),
		),
		pgPolicy('record_eligibility', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.recordEligible}`,
		}),
	],
).enableRLS()

export const discordActivityEvent = pgTable(
	'discord_activity_event',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity({
			name: 'discord_activity_event_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			cache: 1,
		}),
		kind: text().notNull(),
		idLevel: integer('id_level'),
		idUser: integer('id_user'),
		idPreviousUser: integer('id_previous_user'),
		idRecord: integer('id_record'),
		idPreviousRecord: integer('id_previous_record'),
		payload: jsonb()
			.$type<Record<string, unknown>>()
			.notNull()
			.default(sql`'{}'::jsonb`),
		occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'discord_activity_event_level_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'discord_activity_event_user_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idPreviousUser],
			foreignColumns: [user.id],
			name: 'discord_activity_event_previous_user_fkey',
		}).onDelete('set null'),
		foreignKey({
			columns: [table.idRecord],
			foreignColumns: [record.id],
			name: 'discord_activity_event_record_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idPreviousRecord],
			foreignColumns: [record.id],
			name: 'discord_activity_event_previous_record_fkey',
		}).onDelete('set null'),
		check(
			'CK_discord_activity_event_kind',
			sql`${table.kind} IN ('workshop', 'world_record', 'rank_batch')`,
		),
		index('IX_discord_activity_event_kind_id').using(
			'btree',
			table.kind.asc().nullsLast(),
			table.id.asc().nullsLast(),
		),
		index('IX_discord_activity_event_user_occurred').using(
			'btree',
			table.idUser.asc().nullsLast(),
			table.occurredAt.desc().nullsLast(),
		),
		index('IX_discord_activity_event_level_occurred').using(
			'btree',
			table.idLevel.asc().nullsLast(),
			table.occurredAt.desc().nullsLast(),
		),
		pgPolicy('graphql_select_visible_discord_activity_event', {
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`${table.idLevel} IS NULL OR EXISTS (
				SELECT 1 FROM public.level AS discord_visible_level
				WHERE discord_visible_level.id = ${table.idLevel}
					AND discord_visible_level.publicly_visible = true
			)`,
		}),
		pgPolicy('record_eligibility', {
			as: 'restrictive',
			for: 'select',
			to: zeepCentraalGraphqlRole,
			using: sql`zc_private.record_is_eligible(${table.idRecord}) AND zc_private.record_is_eligible(${table.idPreviousRecord})`,
		}),
	],
).enableRLS()

export const discordGuildConfig = zcPrivate.table('discord_guild_config', {
	guildId: bigint('guild_id', { mode: 'bigint' }).primaryKey(),
	linkedRoleId: bigint('linked_role_id', { mode: 'bigint' }),
	dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
	dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
})

export const discordGuildFeed = zcPrivate.table(
	'discord_guild_feed',
	{
		guildId: bigint('guild_id', { mode: 'bigint' }).notNull(),
		kind: text().notNull(),
		channelId: bigint('channel_id', { mode: 'bigint' }).notNull(),
		enabled: boolean().notNull().default(true),
		cursorEventId: bigint('cursor_event_id', { mode: 'bigint' })
			.notNull()
			.default(sql`0`),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		primaryKey({ columns: [table.guildId, table.kind] }),
		check(
			'CK_discord_guild_feed_kind',
			sql`${table.kind} IN ('workshop', 'world_record', 'rank', 'totw', 'totm', 'totd')`,
		),
		index('IX_discord_guild_feed_enabled').using(
			'btree',
			table.enabled.asc().nullsLast(),
			table.kind.asc().nullsLast(),
		),
	],
)

export const discordUserPreference = zcPrivate.table('discord_user_preference', {
	discordId: bigint('discord_id', { mode: 'bigint' }).primaryKey(),
	pingOnWorldRecordLoss: boolean('ping_on_world_record_loss').notNull().default(false),
	dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
})

export const discordLinkCode = zcPrivate.table(
	'discord_link_code',
	{
		codeHash: text('code_hash').primaryKey(),
		idUser: integer('id_user').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
		attempts: integer().notNull().default(0),
		consumedAt: timestamp('consumed_at', { withTimezone: true, mode: 'string' }),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'discord_link_code_user_fkey',
		}).onDelete('cascade'),
		index('IX_discord_link_code_user_expiry').using(
			'btree',
			table.idUser.asc().nullsLast(),
			table.expiresAt.desc().nullsLast(),
		),
	],
)

export const discordOAuthLinkState = zcPrivate.table(
	'discord_oauth_link_state',
	{
		stateHash: text('state_hash').primaryKey(),
		idUser: integer('id_user').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
		consumedAt: timestamp('consumed_at', { withTimezone: true, mode: 'string' }),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'discord_oauth_link_state_user_fkey',
		}).onDelete('cascade'),
		index('IX_discord_oauth_link_state_expiry').using(
			'btree',
			table.expiresAt.asc().nullsLast(),
		),
	],
)

export const discordWatch = zcPrivate.table(
	'discord_watch',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity({
			name: 'discord_watch_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
		}),
		discordId: bigint('discord_id', { mode: 'bigint' }).notNull(),
		kind: text().notNull(),
		targetId: text('target_id').notNull(),
		paused: boolean().notNull().default(false),
		lastError: text('last_error'),
		lastDeliveryKey: text('last_delivery_key'),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		unique('UQ_discord_watch_target').on(table.discordId, table.kind, table.targetId),
		check(
			'CK_discord_watch_kind',
			sql`${table.kind} IN ('player', 'level', 'author', 'tournament')`,
		),
		index('IX_discord_watch_target').using(
			'btree',
			table.kind.asc().nullsLast(),
			table.targetId.asc().nullsLast(),
		),
	],
)

export const discordWorkerState = zcPrivate.table('discord_worker_state', {
	key: text().primaryKey(),
	cursorEventId: bigint('cursor_event_id', { mode: 'bigint' })
		.notNull()
		.default(sql`0`),
	dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
})

export const discordTournamentMessage = zcPrivate.table(
	'discord_tournament_message',
	{
		guildId: bigint('guild_id', { mode: 'bigint' }).notNull(),
		idTournament: integer('id_tournament').notNull(),
		channelId: bigint('channel_id', { mode: 'bigint' }).notNull(),
		messageId: bigint('message_id', { mode: 'bigint' }).notNull(),
		contentHash: text('content_hash').notNull(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		primaryKey({ columns: [table.guildId, table.idTournament] }),
		foreignKey({
			columns: [table.idTournament],
			foreignColumns: [trackTournament.id],
			name: 'discord_tournament_message_tournament_fkey',
		}).onDelete('cascade'),
	],
)

export const discordDigest = zcPrivate.table('discord_digest', {
	guildId: bigint('guild_id', { mode: 'bigint' }).primaryKey(),
	channelId: bigint('channel_id', { mode: 'bigint' }).notNull(),
	dailyEnabled: boolean('daily_enabled').notNull().default(false),
	weeklyEnabled: boolean('weekly_enabled').notNull().default(false),
	deliveryHour: integer('delivery_hour').notNull().default(9),
	weeklyDay: integer('weekly_day').notNull().default(1),
	nextDeliveryAt: timestamp('next_delivery_at', { withTimezone: true, mode: 'string' }),
	leaseUntil: timestamp('lease_until', { withTimezone: true, mode: 'string' }),
	dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
})

export const discordDelivery = zcPrivate.table(
	'discord_delivery',
	{
		guildId: bigint('guild_id', { mode: 'bigint' }).notNull(),
		eventId: bigint('event_id', { mode: 'bigint' }).notNull(),
		channelId: bigint('channel_id', { mode: 'bigint' }).notNull(),
		messageId: bigint('message_id', { mode: 'bigint' }),
		status: text().notNull().default('pending'),
		lastError: text('last_error'),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		primaryKey({ columns: [table.guildId, table.eventId] }),
		foreignKey({
			columns: [table.eventId],
			foreignColumns: [discordActivityEvent.id],
			name: 'discord_delivery_event_fkey',
		}).onDelete('cascade'),
		check('CK_discord_delivery_status', sql`${table.status} IN ('pending', 'sent', 'failed')`),
	],
)

const recordHistoryEntryColumns = {
	historyView: text('history_view').notNull(),
	id: integer().notNull(),
	time: real().notNull(),
	dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' }).notNull(),
	levelId: integer('level_id').notNull(),
	userId: integer('user_id').notNull(),
	userSteamId: bigint('user_steam_id', { mode: 'bigint' }),
	userName: varchar('user_name', { length: 255 }),
	levelXxHash: text('level_xx_hash').notNull(),
	levelName: text('level_name'),
	levelPosition: integer('level_position'),
	contributionRank: integer('contribution_rank'),
	levelPoints: integer('level_points'),
	levelDecayedPoints: real('level_decayed_points'),
	playerDecayedPoints: real('player_decayed_points'),
	isPersonalBest: boolean('is_personal_best').notNull(),
	isWorldRecord: boolean('is_world_record').notNull(),
	hasContribution: boolean('has_contribution').notNull(),
}

const recordHistoryEntryProjection = sql`
	SELECT
		history_entry.history_view,
		history_entry.id,
		history_entry.time,
		history_entry.date_created,
		history_entry.level_id,
		history_entry.user_id,
		record_user.steam_id AS user_steam_id,
		record_user.steam_name AS user_name,
		record_level.xx_hash AS level_xx_hash,
		visible_level_item.name AS level_name,
		history_entry.level_position,
		history_entry.contribution_rank,
		history_entry.level_points,
		history_entry.level_decayed_points,
		history_entry.player_decayed_points,
		history_entry.is_personal_best,
		history_entry.is_world_record,
		history_entry.has_contribution
	FROM (
		SELECT 'recent'::text AS history_view, f.* FROM zc_private.record_history_fact f
		UNION ALL SELECT 'personal-bests'::text AS history_view, f.* FROM zc_private.record_history_fact f
		UNION ALL SELECT 'world-records'::text AS history_view, f.* FROM zc_private.record_history_fact f
	) AS history_entry
	INNER JOIN public."user" AS record_user ON record_user.id = history_entry.user_id
	INNER JOIN public.level AS record_level ON record_level.id = history_entry.level_id
	LEFT JOIN LATERAL (
		SELECT candidate_level_item.name
		FROM public.level_item AS candidate_level_item
		WHERE candidate_level_item.id_level = history_entry.level_id
			AND candidate_level_item.publicly_visible = true
			AND candidate_level_item.deleted = false
		ORDER BY candidate_level_item.updated_at DESC, candidate_level_item.id DESC
		LIMIT 1
	) AS visible_level_item ON true
	WHERE history_entry.history_view = 'recent'
		OR (history_entry.history_view = 'personal-bests' AND history_entry.is_personal_best)
		OR (history_entry.history_view = 'world-records' AND history_entry.is_world_record)
`

export const recordHistoryEntry = pgView('record_history_entry', recordHistoryEntryColumns)
	.with({ securityInvoker: true })
	.as(recordHistoryEntryProjection)

/**
 * ZSL Points Structure
 *
 * - `points` are sorted from 1st place to last place.
 * - `minimumPoints` is the minimum points awarded (e.g if points only define the
 *   top 10 places, the minimum points is awarded to all other places). DNF is
 *   always 0 points.
 * - `bestOf` is how many rounds count towards the user's total points in the
 *   season. E.g, if it is 4 and there are 6 rounds, the user's worst 2 rounds
 *   are ignored when calculating the total season points.
 */
export const zslPointsStructure = pgTable('zsl_points_structure', {
	id: integer().primaryKey().generatedAlwaysAsIdentity({
		name: 'zsl_points_structure_id_seq',
		startWith: 1,
		increment: 1,
		minValue: 1,
		maxValue: 2147483647,
		cache: 1,
	}),
	name: text('name').notNull(),
	points: integer('points').array().notNull(),
	minimumPoints: integer('minimum_points').notNull(),
	bestOf: integer('best_of').notNull(),
	dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
		.notNull()
		.defaultNow(),
	dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(() =>
		new Date().toISOString(),
	),
})

/**
 * ZSL Seasons
 */
export const zslSeason = pgTable(
	'zsl_season',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity({
			name: 'zsl_season_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idPointsStructure: integer('id_points_structure').notNull(),
		name: text('name').notNull(),
		dateStarted: timestamp('start_date', { withTimezone: true, mode: 'string' }).notNull(),
		dateEnded: timestamp('end_date', { withTimezone: true, mode: 'string' }).notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idPointsStructure],
			foreignColumns: [zslPointsStructure.id],
			name: 'zsl_season_points_structure_fkey',
		}).onDelete('cascade'),
		index('IX_zsl_season_points_structure').using(
			'btree',
			table.idPointsStructure.asc().nullsLast(),
		),
	],
)

/**
 * ZSL Rounds
 */
export const zslRound = pgTable(
	'zsl_round',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity({
			name: 'zsl_round_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idSeason: integer('id_season').notNull(),
		name: text('name').notNull(),
		round: integer('round').notNull(),
		workshopId: bigint('workshop_id', { mode: 'bigint' }).notNull(),
		eventDate: timestamp('event_date', { withTimezone: true, mode: 'string' }).notNull(),
		event2Date: timestamp('event2_date', { withTimezone: true, mode: 'string' }),
		submissionStart: timestamp('submission_start', { withTimezone: true, mode: 'string' }),
		submissionEnd: timestamp('submission_end', { withTimezone: true, mode: 'string' }),
		zslVoteEnd: timestamp('zsl_vote_end', { withTimezone: true, mode: 'string' }),
		cosmeticVoteEnd: timestamp('cosmetic_vote_end', { withTimezone: true, mode: 'string' }),
		steamAnnouncementId: bigint('steam_announcement_id', { mode: 'bigint' }),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idSeason],
			foreignColumns: [zslSeason.id],
			name: 'zsl_round_season_fkey',
		}).onDelete('cascade'),
		unique('UQ_zsl_round_season_round').on(table.idSeason, table.round),
		index('IX_zsl_round_season').using('btree', table.idSeason.asc().nullsLast()),
		index('IX_zsl_round_workshop_id').using('btree', table.workshopId.asc().nullsLast()),
		index('IX_zsl_round_event_date').using('btree', table.eventDate.asc().nullsLast()),
	],
)

/**
 * ZSL Levels
 */
export const zslLevel = pgTable(
	'zsl_level',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity({
			name: 'zsl_level_id_seq',
			startWith: 1,
			increment: 1,
			minValue: 1,
			maxValue: 2147483647,
			cache: 1,
		}),
		idRound: integer('id_round').notNull(),
		idLevel: integer('id_level').notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		foreignKey({
			columns: [table.idRound],
			foreignColumns: [zslRound.id],
			name: 'zsl_level_round_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [level.id],
			name: 'zsl_level_level_fkey',
		}),
		index('IX_zsl_level_round').using('btree', table.idRound.asc().nullsLast()),
		index('IX_zsl_level_id').using('btree', table.idLevel.asc().nullsLast()),
	],
)

/**
 * ZSL Level Results
 *
 * This table stores the results of users in a specific level of a ZSL round.
 */
export const zslLevelResult = pgTable(
	'zsl_level_result',
	{
		idLevel: integer('id_level').notNull(),
		idUser: integer('id_user').notNull(),
		idRecord: integer('id_record'), // Optional, can be null if record cannot be matched (e.g user doesn't have GTR)
		position: integer('position').notNull(), // Position in the level result. Duplicate points have the same position.
		points: integer('points').notNull(), // Points earned from points structure
		time: real('time').notNull(),
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		primaryKey({ columns: [table.idLevel, table.idUser] }),
		foreignKey({
			columns: [table.idLevel],
			foreignColumns: [zslLevel.id],
			name: 'zsl_level_result_level_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'zsl_level_result_user_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idRecord],
			foreignColumns: [record.id],
			name: 'zsl_level_result_record_fkey',
		}).onDelete('cascade'),
		index('IX_zsl_level_result_user').using('btree', table.idUser.asc().nullsLast()),
		index('IX_zsl_level_result_record').using('btree', table.idRecord.asc().nullsLast()),
		index('IX_zsl_level_result_position').using('btree', table.position.asc().nullsLast()),
		index('IX_zsl_level_result_level_position_user').using(
			'btree',
			table.idLevel.asc().nullsLast(),
			table.position.asc().nullsLast(),
			table.idUser.asc().nullsLast(),
		),
		index('IX_zsl_level_result_date_created').using(
			'btree',
			table.dateCreated.asc().nullsLast(),
		),
	],
)

/**
 * Round Results
 *
 * This table stores the results of users in a specific round of a ZSL season.
 */
export const zslRoundResult = pgTable(
	'zsl_round_result',
	{
		idRound: integer('id_round').notNull(), // Foreign key to zsl_round
		idUser: integer('id_user').notNull(), // Foreign key to user
		position: integer('position').notNull(), // Position in the round result. Duplicate points have the same position.
		points: integer('points').notNull(), // Total points earned in the round
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		primaryKey({ columns: [table.idRound, table.idUser] }),
		foreignKey({
			columns: [table.idRound],
			foreignColumns: [zslRound.id],
			name: 'zsl_round_result_round_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'zsl_round_result_user_fkey',
		}).onDelete('cascade'),
		index('IX_zsl_round_result_user').using('btree', table.idUser.asc().nullsLast()),
		index('IX_zsl_round_result_position').using('btree', table.position.asc().nullsLast()),
		index('IX_zsl_round_result_round_position_user').using(
			'btree',
			table.idRound.asc().nullsLast(),
			table.position.asc().nullsLast(),
			table.idUser.asc().nullsLast(),
		),
		index('IX_zsl_round_result_date_created').using(
			'btree',
			table.dateCreated.asc().nullsLast(),
		),
	],
)

/**
 * ZSL Season Results
 *
 * This table stores the results of users in a specific season of ZSL.
 */
export const zslSeasonResult = pgTable(
	'zsl_season_result',
	{
		idSeason: integer('id_season').notNull(), // Foreign key to zsl_season
		idUser: integer('id_user').notNull(), // Foreign key to user
		position: integer('position').notNull(), // Position in the season result. Duplicate points have the same position.
		points: integer('points').notNull(), // Total points earned in the season
		dateCreated: timestamp('date_created', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' }).$onUpdate(
			() => new Date().toISOString(),
		),
	},
	(table) => [
		primaryKey({ columns: [table.idSeason, table.idUser] }),
		foreignKey({
			columns: [table.idSeason],
			foreignColumns: [zslSeason.id],
			name: 'zsl_season_result_season_fkey',
		}).onDelete('cascade'),
		foreignKey({
			columns: [table.idUser],
			foreignColumns: [user.id],
			name: 'zsl_season_result_user_fkey',
		}).onDelete('cascade'),
		index('IX_zsl_season_result_user').using('btree', table.idUser.asc().nullsLast()),
		index('IX_zsl_season_result_position').using('btree', table.position.asc().nullsLast()),
		index('IX_zsl_season_result_season_position_user').using(
			'btree',
			table.idSeason.asc().nullsLast(),
			table.position.asc().nullsLast(),
			table.idUser.asc().nullsLast(),
		),
		index('IX_zsl_season_result_date_created').using(
			'btree',
			table.dateCreated.asc().nullsLast(),
		),
	],
)

/** Published, complete ZSL practice bundle; workers replace reference atomically. */
export const zslPracticePlaylist = zcPrivate.table(
	'zsl_practice_playlist',
	{
		idZslRound: integer('id_zsl_round')
			.notNull()
			.references(() => zslRound.id, { onDelete: 'cascade' }),
		playlistUrl: text('playlist_url').notNull(),
		objectKey: text('object_key').notNull(),
		contentSha256: text('content_sha256').notNull(),
		byteSize: integer('byte_size').notNull(),
		dateUpdated: timestamp('date_updated', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		primaryKey({ columns: [table.idZslRound, table.playlistUrl] }),
		check(
			'zsl_practice_playlist_content_sha256_check',
			sql`${table.contentSha256} ~ '^[0-9a-f]{64}$'`,
		),
		check(
			'zsl_practice_playlist_byte_size_check',
			sql`${table.byteSize} > 0 AND ${table.byteSize} <= 1048576`,
		),
	],
)

export const zslAdminChange = zcPrivate.table(
	'zsl_admin_change',
	{
		id: bigint({ mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity(),
		entity: text().notNull(),
		entityId: integer('entity_id').notNull(),
		actorSteamId: bigint('actor_steam_id', { mode: 'bigint' }).notNull(),
		previous: jsonb(),
		current: jsonb().notNull(),
		changedAt: timestamp('changed_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.default(sql`clock_timestamp()`),
	},
	(table) => [
		index('zsl_admin_change_entity').on(table.entity, table.entityId),
		check(
			'zsl_admin_change_entity_check',
			sql`${table.entity} IN ('round', 'season', 'points', 'tournament', 'warmup', 'practice')`,
		),
	],
)

export const zslPlaylistRevision = zcPrivate.table(
	'zsl_playlist_revision',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity(),
		roundId: integer('round_id')
			.notNull()
			.references(() => zslRound.id),
		kind: text().notNull(),
		source: text(),
		state: text().notNull().default('queued'),
		diagnostics: jsonb()
			.notNull()
			.default(sql`'[]'::jsonb`),
		bundle: jsonb(),
		updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.default(sql`clock_timestamp()`),
	},
	(table) => [
		index('zsl_playlist_revision_round_kind').on(table.roundId, table.kind, table.id.desc()),
		check(
			'zsl_playlist_revision_kind_check',
			sql`${table.kind} IN ('tournament', 'warmup', 'practice')`,
		),
		check(
			'zsl_playlist_revision_check',
			sql`(${table.kind} <> 'warmup') = (${table.source} IS NOT NULL)`,
		),
	],
)

export const zslReadinessAlert = zcPrivate.table(
	'zsl_readiness_alert',
	{
		roundId: integer('round_id')
			.notNull()
			.references(() => zslRound.id),
		timeslot: integer().notNull(),
		startsAt: timestamp('starts_at', { withTimezone: true, mode: 'string' }).notNull(),
		hours: integer().notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.roundId, table.timeslot, table.startsAt, table.hours] }),
	],
)

// Private queue mirror. Diesel owns migrations; GraphQL introspects public schema only.
export const zcJobs = pgSchema('zc_jobs')
export const queueJob = zcJobs.table(
	'job',
	{
		lane: text().notNull(),
		id: bigint({ mode: 'bigint' }).notNull(),
		task: text().notNull(),
		payload: jsonb().notNull(),
		jobKey: text('job_key'),
		lockGroup: text('lock_group'),
		attempts: integer().notNull().default(0),
		maxAttempts: integer('max_attempts').notNull(),
		generation: bigint({ mode: 'bigint' }).notNull().default(0n),
		running: boolean().notNull().default(false),
		leaseUntil: timestamp('lease_until', { withTimezone: true, mode: 'string' }),
		traceparent: text(),
		tracestate: text(),
	},
	(table) => [primaryKey({ columns: [table.lane, table.id] })],
)

export const unsoaped = pgTable('unsoaped', {
	year: smallint().primaryKey(),
	stats: jsonb().notNull(),
})
export const unsoapedPlayer = pgTable(
	'unsoaped_player',
	{
		steamId: bigint('steam_id', { mode: 'bigint' }).notNull(),
		year: smallint()
			.notNull()
			.references(() => unsoaped.year),
		stats: jsonb().notNull(),
	},
	(table) => [primaryKey({ columns: [table.steamId, table.year] })],
)

export const streamkistAnnouncements = streamkist.table(
	'announcements',
	{
		streamId: text('stream_id').notNull(),
		gameId: text('game_id').notNull(),
		guildId: text('guild_id').notNull(),
		userId: text('user_id').notNull(),
		announcedAt: timestamp('announced_at', { withTimezone: true, mode: 'string' }).notNull(),
		estimated: boolean('estimated').notNull().default(false),
		recordedAt: timestamp('recorded_at', { withTimezone: true, mode: 'string' })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		primaryKey({ columns: [table.streamId, table.gameId, table.guildId] }),
		index('streamkist_announcements_game').on(table.gameId, table.streamId),
		index('streamkist_announcements_user').on(table.userId, table.announcedAt),
	],
)
