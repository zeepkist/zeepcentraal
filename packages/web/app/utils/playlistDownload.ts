import type { LocalPlaylist } from '~/types/app'

import { normalizePlaylistFilename, serializePlaylist } from './playlist'
import {
	type PublicSubmission,
	serializeSubmissionPlaylist,
	type SubmissionContest,
} from './superLeagueSubmission'

function download(name: string, content: string) {
	const url = URL.createObjectURL(new Blob([content], { type: 'application/json;charset=utf-8' }))
	const link = document.createElement('a')
	link.href = url
	link.download = normalizePlaylistFilename(name)
	link.click()
	URL.revokeObjectURL(url)
}

export function downloadPlaylist(playlist: LocalPlaylist) {
	download(playlist.name, serializePlaylist(playlist))
}

export function downloadSubmissionPlaylist(
	contest: SubmissionContest,
	submissions: PublicSubmission[],
) {
	const name = contest.name + ' - Submissions'
	download(name, serializeSubmissionPlaylist(name, submissions))
}
