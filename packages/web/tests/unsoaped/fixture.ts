import { presenter } from '../../app/components/unsoaped/story-content'
import { unsoapedSnapshot } from '../../shared/unsoaped/data'
import { featuredTracks } from './featured-tracks'
import { lobbyActivity } from './lobby'
import names from './snapshot-entities.json'
import images from './snapshot-thumbnails.json'
export const versions = [
	'0.40.1',
	'0.40.2',
	'0.40.3',
	'0.41.1',
	'0.41.2',
	'1.0.0',
	'1.1.0',
	'1.1.1',
	'1.2.0',
	'1.2.1',
	'1.2.2',
	'1.3.0',
	'1.3.1',
	'1.3.2',
	'1.4.0',
	'1.5.0',
	'1.5.1',
	'1.5.2',
	'1.5.3',
	'1.6.0',
	'1.7.0',
	'1.7.1',
	'1.7.2',
	'1.8.1',
	'1.9.0',
	'1.9.1',
	'1.9.2',
	'1.9.3',
	'1.9.4',
	'1.9.5',
	'1.9.6',
	'1.9.7',
	'1.10.0',
]
export const presentUnsoaped = presenter({
	names,
	images,
	tracks: featuredTracks,
	versions,
	calendar: lobbyActivity,
})
export const unsoapedFixture = presentUnsoaped(unsoapedSnapshot)
