import { unsoapedSnapshot } from '../../../shared/unsoaped/data'
import type { UnsoapedSnapshot } from '../../../shared/unsoaped/schema'
import {
	storyViewSchema,
	type UnsoapedBlock,
	type UnsoapedChapter,
	type UnsoapedMetric,
} from './story-schema'

type Value = number | string
type MetricCopy = string | [label: string, unit: UnsoapedMetric['unit']]
type Block<T extends UnsoapedBlock['type']> = Extract<UnsoapedBlock, { type: T }>
type BlockCopy =
	| (Omit<Block<'stats'> | Block<'comparison'> | Block<'summary'>, 'metrics'> & {
			metrics: MetricCopy[]
	  })
	| (Omit<Block<'chart'>, 'points' | 'metrics'> & { points: string[]; metrics?: MetricCopy[] })
	| (Omit<Block<'ranking'>, 'ranking' | 'metrics'> & {
			ranking: MetricCopy[]
			metrics?: MetricCopy[]
	  })
	| (Omit<Block<'award'>, 'ranking'> & { ranking: MetricCopy[] })
	| (Omit<Block<'preview'>, 'items' | 'playlist' | 'replay'> & {
			items: { panels: { label: string; metrics: MetricCopy[] }[]; live?: string }[]
			playlist?: number
			replay?: number
	  })
type ChapterCopy = Omit<UnsoapedChapter, 'blocks'> & { blocks: BlockCopy[] }

const entityNames: Record<string, string> = {
	november: 'November',
	concrete: 'Concrete',
	sand: 'Sand',
	'61d1198ce56ec9331c5184ca8b78f905': 'Velocity Valley',
	'76561199999999996': 'GravityWho',
	'76561199999999993': 'IceFox',
	'76561199999999999': 'SoapRacer',
	'20dcaa0d128c79fd5a30feaa9efe80bc': 'Endless Descent',
	'1a9d13389111ecb16cc805c5672dafcd': 'Soap Opera',
	'1e6256ecb665f129a1af150bd86809bb': 'Velvet Switchback',
	'76561199999999991': 'LoopLab',
	eda27b2e2f3a6ddbf0233cb489e899f8: 'Mega Descent',
	'40f31f24fbf19c57c190b44599151828': 'Tiny Turn',
	'straight-road': 'Straight road',
	'blue-pennant': 'Blue pennant',
	'7d80a01e27c757793ce7a72335137092': 'Loop Century',
	'8f1a0c0ce854a709f92ebf36470b9398': 'Relay Race',
	'76561199999999998': 'BrakeLate',
	'76561199999999988': 'VelocityKid',
	'76561199999999994': 'HonkIfLost',
	'76561199999999992': 'LeftLane',
	'76561199999999989': 'RightLane',
	'76561199999999990': 'PaintBox',
	'65091c68402db5248d8a0dbf1424d8fa': 'Short Stack',
	'83c090badbf2ee93fc6398b8f6a77c89': 'Over the Top',
	'76561199999999997': 'CircuitSmith',
	'76561199999999995': 'GreyScale',
	'super-league-final': 'Super League final',
	b51966de6c3f5f4550e60b59add16355: 'Ice Breaker',
	a1fec58dde0e3e1fd5b1b68c18ef6163: 'Morning Roll',
	wednesday: 'Wednesday',
	f71b077c643016744486eeb040c41aeb: 'Gravity Garden',
	'decorative-arch': 'Decorative arch',
	purple: 'Purple',
	'support-beam-purple': 'Support beam + purple',
	'the-detail-artist': 'The Detail Artist',
	'full-season': 'Full season',
	'super-league-november': 'Super League November',
	'the-explorer': 'The Explorer',
	'the-crowd-pleaser': 'The Crowd Pleaser',
	'the-fan-favourite': 'The Fan Favourite',
	'the-masterpiece': 'The Masterpiece',
	'the-colourist': 'The Colourist',
	'the-specialist': 'The Specialist',
	'exclusive-apex': 'Exclusive Apex',
	'the-master-builder': 'The Master Builder',
	'the-engineer': 'The Engineer',
	'track-of-the-day': 'Track of the Day',
}

function entity(value: Value | undefined) {
	return typeof value === 'string' ? entityNames[value] : undefined
}

const workshop = {
	3811485780: {
		UID: 't3DP6_N3pkyWCvK_[CSC]Tommygaming',
		Name: 'Sunup Smiles',
		Author: '[CSC]Tommygaming',
	},
	3672419317: {
		UID: 'Fullspeed II-rex-01KJ6EWBTJSF0NCSFFR7KS08Q1',
		Name: 'ZSL - The Night',
		Author: '[Dino] Rex',
	},
} as const

function playlistLevel(id: Value | undefined) {
	const WorkshopID = Number(id)
	const item = workshop[WorkshopID as keyof typeof workshop]
	return item && { ...item, WorkshopID }
}

function presentBlock(copy: BlockCopy, values: Value[] = [], year: number) {
	let index = 0
	const read = () => values[index++]
	const metric = (definition: MetricCopy) => {
		const [label, unit] = typeof definition === 'string' ? [definition, 'count'] : definition
		const raw = read()
		return { label, unit, value: unit === 'text' ? entity(raw) : raw }
	}
	switch (copy.type) {
		case 'chart': {
			const labels =
				copy.style === 'calendar'
					? Array.from(
							{ length: (Date.UTC(year + 1, 0) - Date.UTC(year, 0)) / 86_400_000 },
							(_, day) =>
								new Date(Date.UTC(year, 0, day + 1)).toISOString().slice(0, 10),
						)
					: copy.points
			const points = labels.map((label) => ({ label, value: read() }))
			return { ...copy, points, metrics: copy.metrics?.map(metric) }
		}
		case 'ranking':
		case 'award': {
			const ranking = copy.ranking.map((definition) => ({
				name: entity(read()),
				place: read(),
				result: metric(definition),
			}))
			return copy.type === 'award'
				? { ...copy, ranking }
				: { ...copy, ranking, metrics: copy.metrics?.map(metric) }
		}
		case 'preview': {
			const items = copy.items.map((item) => ({
				...item,
				title: entity(read()),
				panels: item.panels.map((panel) => ({
					...panel,
					metrics: panel.metrics.map(metric),
				})),
			}))
			const playlist =
				copy.playlist && Array.from({ length: copy.playlist }, () => playlistLevel(read()))
			const replay = copy.replay && {
				seconds: read(),
				points: Array.from({ length: copy.replay }, () => ({ x: read(), y: read() })),
			}
			return { ...copy, items, playlist, replay }
		}
		default:
			return { ...copy, metrics: copy.metrics.map(metric) }
	}
}

function chapters(copy: ChapterCopy[], { year, values }: UnsoapedSnapshot['community']) {
	return copy.map((chapter) => ({
		...chapter,
		blocks: chapter.blocks.map((block) => presentBlock(block, values[block.id], year)),
	}))
}

const communityCopy = [
	{
		id: 'racing',
		title: 'Gravity was busy.',
		intro: 'A whole year of racing, measured in milliseconds.',
		theme: 'violet',
		art: 'track',
		pinned: true,
		blocks: [
			{
				id: 'the-year-in-numbers',
				concept: 1,
				title: 'The Year in Numbers',
				type: 'stats',
				metrics: ['Records', 'Active players', 'Levels played', 'Workshop uploads'],
			},
			{
				id: 'a-growing-community',
				concept: 2,
				title: 'A Growing Community',
				type: 'stats',
				metrics: ['New players', 'Returning players', ['Player growth', 'percent']],
			},
			{
				id: 'every-millisecond-counts',
				concept: 3,
				title: 'Every Millisecond Counts',
				type: 'stats',
				metrics: [
					'Personal Best improvements',
					'World Record claims',
					['Time saved', 'milliseconds'],
				],
			},
			{
				id: 'a-year-of-racing',
				concept: 4,
				title: 'A Year of Racing',
				type: 'stats',
				metrics: [
					['Recorded racing', 'hours'],
					'Equivalent days',
					'Equivalent months',
					'Equivalent years',
				],
			},
			{
				id: 'around-the-world',
				concept: 5,
				title: 'Around the World',
				type: 'stats',
				metrics: [
					['Distance', 'km'],
					['Laps around Earth', 'ratio'],
					['Moon trips', 'ratio'],
				],
			},
			{
				id: 'a-year-that-never-stood-still',
				concept: 6,
				title: 'A Year That Never Stood Still',
				type: 'chart',
				style: 'months',
				unit: 'count',
				points: [
					'Jan',
					'Feb',
					'Mar',
					'Apr',
					'May',
					'Jun',
					'Jul',
					'Aug',
					'Sep',
					'Oct',
					'Nov',
					'Dec',
				],
				metrics: [['Busiest month', 'text'], ['Busiest day', 'date'], 'Active days'],
			},
			{
				id: 'bigger-than-last-year',
				concept: 7,
				title: 'Bigger Than Last Year',
				type: 'comparison',
				metrics: [
					['Records growth', 'percent'],
					['Players growth', 'percent'],
					['Levels growth', 'percent'],
					['Creators growth', 'percent'],
					['Distance growth', 'percent'],
					['Racing time growth', 'percent'],
				],
			},
			{
				id: 'never-race-alone',
				concept: 8,
				title: 'Never Race Alone',
				type: 'stats',
				metrics: ['Peak concurrent players', 'Largest lobby', 'Lobby sessions', 'Hosts'],
			},
		],
	},
	{
		id: 'telemetry',
		title: 'Four wheels optional.',
		intro: 'Where the wheels went and what everyone did behind them.',
		theme: 'ice',
		art: 'speed',
		blocks: [
			{
				id: 'every-kind-of-road',
				concept: 9,
				title: 'Every Kind of Road',
				type: 'chart',
				style: 'bars',
				unit: 'km',
				points: ['Concrete', 'Asphalt', 'Grass', 'Ice', 'Sand'],
				metrics: [
					['Most driven', 'text'],
					['Rarest driven', 'text'],
				],
			},
			{
				id: 'the-sound-of-zeepkist',
				concept: 10,
				title: 'The Sound of Zeepkist',
				type: 'stats',
				metrics: ['Horn presses', ['Honking', 'hours'], ['Presses per run', 'ratio']],
			},
			{
				id: 'putting-on-the-brakes',
				concept: 11,
				title: 'Putting on the Brakes',
				type: 'stats',
				metrics: ['Brake presses', ['Braking', 'hours'], 'Brake-free runs'],
			},
			{
				id: 'left-or-right',
				concept: 12,
				title: 'Left or Right?',
				type: 'stats',
				metrics: [
					['Steering left', 'hours'],
					['Steering right', 'hours'],
					['Driving straight', 'hours'],
				],
			},
			{
				id: 'gravity-had-other-plans',
				concept: 13,
				title: 'Gravity Had Other Plans',
				type: 'chart',
				style: 'wheels',
				unit: 'seconds',
				points: ['Airborne', 'One wheel', 'Two wheels', 'Three wheels', 'Four wheels'],
			},
			{
				id: 'built-for-speed',
				concept: 14,
				title: 'Built for Speed',
				type: 'stats',
				metrics: [
					['Peak speed', 'km/h'],
					['Average speed', 'km/h'],
					['Fastest run', 'text'],
				],
			},
		],
	},
	{
		id: 'medals',
		title: 'Beyond Author Time.',
		intro: 'From first Bronze to a league of your own.',
		theme: 'lime',
		art: 'medals',
		blocks: [
			{
				id: 'a-mountain-of-medals',
				concept: 15,
				title: 'A Mountain of Medals',
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: ['Bronze', 'Silver', 'Gold', 'Author', 'Expert', 'Apex'],
			},
			{
				id: 'beyond-author-time',
				concept: 16,
				title: 'Beyond Author Time',
				type: 'stats',
				metrics: [
					'Expert tracks',
					'Apex tracks',
					'Expert racers',
					'Apex racers',
					'Expert medals',
					'Apex medals',
				],
			},
			{
				id: 'in-a-league-of-their-own',
				concept: 17,
				title: 'In a League of Their Own',
				type: 'ranking',
				ranking: [
					'Exclusive Apex medals',
					'Exclusive Apex medals',
					'Exclusive Apex medals',
				],
			},
			{
				id: 'the-elite-club',
				concept: 18,
				title: 'The Elite Club',
				type: 'stats',
				metrics: ['Top 10%', 'Top 5%', 'Top 1%', 'Top 0.5%', 'Top 0.1%', 'Top 0.05%'],
			},
			{
				id: 'adventure-awaits',
				concept: 19,
				title: 'Adventure Awaits',
				type: 'stats',
				metrics: [
					'Adventure racers',
					'Levels completed',
					'Series completed',
					'Full completions',
				],
			},
		],
	},
	{
		id: 'workshop',
		title: 'Built by you.',
		intro: 'The tracks that kept the community rolling.',
		theme: 'pink',
		art: 'track',
		blocks: [
			{
				id: 'a-world-built-by-you',
				concept: 20,
				title: 'A World Built by You',
				type: 'stats',
				metrics: ['New tracks', 'Creators', 'First-time creators', 'Collaborations'],
			},
			{
				id: 'the-communitys-favourite-tracks',
				concept: 21,
				title: "The Community's Favourite Tracks",
				type: 'stats',
				metrics: [
					['Most played', 'text'],
					['Most replayed', 'text'],
					['Highest rated', 'text'],
					['Most positive votes', 'text'],
				],
			},
			{
				id: 'the-builders-felt-the-love',
				concept: 22,
				title: 'The Builders Felt the Love',
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: ['--', '-', '+', '++'],
				metrics: ['Votes cast', ['Approval', 'percent']],
			},
			{
				id: 'the-people-behind-the-tracks',
				concept: 23,
				title: 'The People Behind the Tracks',
				type: 'stats',
				metrics: [
					['Most played creator', 'text'],
					'Unique racers reached',
					'Records on tracks',
					['Racing time generated', 'hours'],
				],
			},
		],
	},
	{
		id: 'building',
		title: 'Brick by brick.',
		intro: 'A closer look at the things creators put together.',
		theme: 'ice',
		art: 'blocks',
		pinned: true,
		blocks: [
			{
				id: 'brick-by-brick',
				concept: 24,
				title: 'Brick by Brick',
				type: 'stats',
				metrics: ['Published blocks', 'Average per level', 'Median per level'],
			},
			{
				id: 'big-and-small',
				concept: 25,
				title: 'Big and Small',
				type: 'chart',
				style: 'scale',
				unit: 'count',
				points: ['Tiny Turn', 'Median', 'Average', 'Mega Descent'],
				metrics: [
					['Largest track', 'text'],
					['Smallest track', 'text'],
				],
			},
			{
				id: 'the-communitys-toolbox',
				concept: 26,
				title: "The Community's Toolbox",
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: ['Straight road', 'Curved road', 'Support beam'],
				metrics: [
					['Most placed', 'text'],
					['Appears in most levels', 'text'],
				],
			},
			{
				id: 'the-forgotten-blocks',
				concept: 27,
				title: 'The Forgotten Blocks',
				type: 'stats',
				metrics: [['Rarest used', 'text'], 'Available but unused', 'Used once'],
			},
			{
				id: 'a-year-in-colour',
				concept: 28,
				title: 'A Year in Colour',
				type: 'chart',
				style: 'paints',
				unit: 'percent',
				points: [
					'Concrete',
					'Grass',
					'Asphalt',
					'Ice',
					'Orange',
					'Yellow',
					'Purple',
					'Other',
				],
				metrics: ['Unique paints'],
			},
			{
				id: 'perfect-combinations',
				concept: 29,
				title: 'Perfect Combinations',
				type: 'stats',
				metrics: [
					'Straight road + concrete',
					'Curved road + asphalt',
					'Support beam + purple',
				],
			},
			{
				id: 'creative-diversity',
				concept: 30,
				title: 'Creative Diversity',
				type: 'stats',
				metrics: [
					'Average block types',
					'Average paints',
					['Catalogue coverage', 'percent'],
					['Most diverse', 'text'],
				],
			},
			{
				id: 'checkpoint-to-checkpoint',
				concept: 31,
				title: 'Checkpoint to Checkpoint',
				type: 'stats',
				metrics: [
					'Checkpoints',
					['Average per level', 'ratio'],
					'Most checkpoints',
					['Track', 'text'],
				],
			},
			{
				id: 'powered-by-logic',
				concept: 32,
				title: 'Powered by Logic',
				type: 'stats',
				metrics: [
					'Logic blocks',
					['Levels using logic', 'percent'],
					['Average on logic levels', 'ratio'],
					['Most complex', 'text'],
				],
			},
		],
	},
	{
		id: 'competitions',
		title: 'Down to the millisecond.',
		intro: 'Big stages, tight finishes and winning tracks.',
		theme: 'orange',
		art: 'podium',
		blocks: [
			{
				id: 'the-big-stage',
				concept: 33,
				title: 'The Big Stage',
				type: 'stats',
				metrics: ['Rounds', 'Unique competitors', 'Entries', 'Largest round'],
			},
			{
				id: 'super-league-champions',
				concept: 34,
				title: 'Super League Champions',
				type: 'ranking',
				ranking: ['Championship points', 'Championship points', 'Championship points'],
				metrics: [
					['Champion', 'text'],
					'Round wins',
					'Podiums',
					['Final round winner', 'text'],
				],
			},
			{
				id: 'level-contest-creations',
				concept: 35,
				title: 'Level Contest Creations',
				type: 'stats',
				metrics: ['Contests', 'Submissions', 'Participants', 'Collaborations', 'Votes'],
			},
			{
				id: 'award-winning-tracks',
				concept: 36,
				title: 'Award-Winning Tracks',
				type: 'stats',
				metrics: [
					['Track Layout', 'text'],
					['Decoration', 'text'],
					['Overall', 'text'],
				],
			},
			{
				id: 'track-of-the-day',
				concept: 37,
				title: 'Track of the Day',
				type: 'stats',
				metrics: ['Events', 'Racers', 'Entries', 'Winners', 'First-time winners'],
			},
			{
				id: 'track-of-the-week',
				concept: 38,
				title: 'Track of the Week',
				type: 'stats',
				metrics: ['Events', 'Racers', 'Entries', 'Winners', 'First-time winners'],
			},
			{
				id: 'track-of-the-month',
				concept: 39,
				title: 'Track of the Month',
				type: 'stats',
				metrics: ['Events', 'Racers', 'Entries', 'Winners', 'First-time winners'],
			},
			{
				id: 'down-to-the-millisecond',
				concept: 40,
				title: 'Down to the Millisecond',
				type: 'stats',
				metrics: [
					['Closest victory', 'milliseconds'],
					['Largest margin', 'milliseconds'],
					['Closest finish', 'text'],
				],
			},
		],
	},
	{
		id: 'racing-awards',
		title: 'The racing awards.',
		intro: 'Meet the racers who set the pace.',
		theme: 'ink',
		art: 'podium',
		pinned: true,
		blocks: [
			{
				id: 'the-record-machine',
				concept: 41,
				title: 'The Record Machine',
				type: 'award',
				criteria: 'most records submitted.',
				ranking: ['Records', 'Records'],
			},
			{
				id: 'the-perfectionist',
				concept: 42,
				title: 'The Perfectionist',
				type: 'award',
				criteria: 'most Personal Best improvements.',
				ranking: ['Personal Best improvements', 'Personal Best improvements'],
			},
			{
				id: 'the-world-record-hunter',
				concept: 43,
				title: 'The World Record Hunter',
				type: 'award',
				criteria: 'most World Record claims.',
				ranking: ['World Record claims', 'World Record claims'],
			},
			{
				id: 'the-grinder',
				concept: 44,
				title: 'The Grinder',
				type: 'award',
				criteria: 'most records submitted by one player on a single level.',
				ranking: ['Runs on Endless Descent', 'Runs on Velocity Valley'],
			},
			{
				id: 'the-explorer',
				concept: 45,
				title: 'The Explorer',
				type: 'award',
				criteria: 'most unique levels played.',
				ranking: ['Unique levels', 'Unique levels'],
			},
			{
				id: 'the-apex-predator',
				concept: 46,
				title: 'The Apex Predator',
				type: 'award',
				criteria: 'most Apex medals earned.',
				ranking: ['Apex medals earned', 'Apex medals earned'],
			},
			{
				id: 'in-a-league-of-their-own-award',
				concept: 47,
				title: 'In a League of Their Own',
				type: 'award',
				criteria: 'most exclusive Apex medals.',
				ranking: ['Exclusive Apex medals', 'Exclusive Apex medals'],
			},
			{
				id: 'the-speed-demon',
				concept: 48,
				title: 'The Speed Demon',
				type: 'award',
				criteria: 'highest validated recorded speed.',
				ranking: [
					['Validated speed', 'km/h'],
					['Validated speed', 'km/h'],
				],
			},
			{
				id: 'the-marathon-racer',
				concept: 49,
				title: 'The Marathon Racer',
				type: 'award',
				criteria: 'most recorded racing time.',
				ranking: [
					['Racing time', 'hours'],
					['Racing time', 'hours'],
				],
			},
			{
				id: 'the-globetrotter',
				concept: 50,
				title: 'The Globetrotter',
				type: 'award',
				criteria: 'greatest total distance travelled.',
				ranking: [
					['Distance', 'km'],
					['Distance', 'km'],
				],
			},
		],
	},
	{
		id: 'driving-awards',
		title: 'The driving awards.',
		intro: 'Every honk, skid and second in the air counts.',
		theme: 'orange',
		art: 'speed',
		blocks: [
			{
				id: 'the-flying-dutchman',
				concept: 51,
				title: 'The Flying Dutchman',
				type: 'award',
				criteria: 'most time with all four wheels off the ground.',
				ranking: [
					['Airborne time', 'hours'],
					['Airborne time', 'hours'],
				],
			},
			{
				id: 'the-horn-enthusiast',
				concept: 52,
				title: 'The Horn Enthusiast',
				type: 'award',
				criteria: 'most horn presses.',
				ranking: ['Horn presses', 'Horn presses'],
			},
			{
				id: 'the-brake-checker',
				concept: 53,
				title: 'The Brake Checker',
				type: 'award',
				criteria: 'most brake presses.',
				ranking: ['Brake presses', 'Brake presses'],
			},
			{
				id: 'the-ice-skater',
				concept: 54,
				title: 'The Ice Skater',
				type: 'award',
				criteria: 'greatest distance travelled on ice.',
				ranking: [
					['Distance on ice', 'km'],
					['Distance on ice', 'km'],
				],
			},
			{
				id: 'the-wheel-wizard',
				concept: 55,
				title: 'The Wheel Wizard',
				type: 'award',
				criteria: 'most time driving with only one wheel grounded.',
				ranking: [
					['One-wheel time', 'hours'],
					['One-wheel time', 'hours'],
				],
			},
			{
				id: 'the-left-turn-specialist',
				concept: 56,
				title: 'The Left Turn Specialist',
				type: 'award',
				criteria:
					'highest proportion of directional steering spent steering left, subject to minimum activity. Minimum 10 hours of directional steering.',
				ranking: [
					['Left steering share', 'percent'],
					['Left steering share', 'percent'],
				],
			},
			{
				id: 'the-right-turn-specialist',
				concept: 57,
				title: 'The Right Turn Specialist',
				type: 'award',
				criteria:
					'equivalent award for steering right. Minimum 10 hours of directional steering.',
				ranking: [
					['Right steering share', 'percent'],
					['Right steering share', 'percent'],
				],
			},
		],
	},
	{
		id: 'building-awards',
		title: 'The building awards.',
		intro: 'Celebrating the people behind the tracks.',
		theme: 'violet',
		art: 'blocks',
		blocks: [
			{
				id: 'the-architect',
				concept: 58,
				title: 'The Architect',
				type: 'award',
				criteria: 'most new Workshop levels published.',
				ranking: ['Workshop publications', 'Workshop publications'],
			},
			{
				id: 'the-master-builder',
				concept: 59,
				title: 'The Master Builder',
				type: 'award',
				criteria: 'most blocks across newly published levels.',
				ranking: ['Published blocks', 'Published blocks'],
			},
			{
				id: 'the-minimalist',
				concept: 60,
				title: 'The Minimalist',
				type: 'award',
				criteria:
					'highly rated creation with exceptionally few blocks. At least 25 votes and 90% approval.',
				ranking: ['Blocks', 'Blocks'],
			},
			{
				id: 'the-maximalist',
				concept: 61,
				title: 'The Maximalist',
				type: 'award',
				criteria: 'published level containing the most blocks.',
				ranking: ['Blocks', 'Blocks'],
			},
			{
				id: 'the-colourist',
				concept: 62,
				title: 'The Colourist',
				type: 'award',
				criteria: 'most unique paints used across published levels.',
				ranking: ['Distinct paints', 'Distinct paints'],
			},
			{
				id: 'the-engineer',
				concept: 63,
				title: 'The Engineer',
				type: 'award',
				criteria: 'most logic blocks used across published levels.',
				ranking: ['Logic blocks', 'Logic blocks'],
			},
			{
				id: 'the-inventor',
				concept: 64,
				title: 'The Inventor',
				type: 'award',
				criteria: 'most unique block types used.',
				ranking: ['Distinct blocks', 'Distinct blocks'],
			},
			{
				id: 'the-detail-artist',
				concept: 65,
				title: 'The Detail Artist',
				type: 'award',
				criteria: 'most decorative blocks used.',
				ranking: ['Decorative blocks', 'Decorative blocks'],
			},
			{
				id: 'the-specialist',
				concept: 66,
				title: 'The Specialist',
				type: 'award',
				criteria:
					'strongest statistically significant preference for an uncommon block. At least 100 placements across published tracks.',
				ranking: [
					['Blue pennant usage vs community', 'ratio'],
					['Decorative arch usage vs community', 'ratio'],
				],
			},
			{
				id: 'the-monochromist',
				concept: 67,
				title: 'The Monochromist',
				type: 'award',
				criteria:
					'most consistent paint palette, subject to minimum construction size. At least 1,000 painted blocks.',
				ranking: [
					['Dominant paint share', 'percent'],
					['Dominant paint share', 'percent'],
				],
			},
			{
				id: 'the-rainbow',
				concept: 68,
				title: 'The Rainbow',
				type: 'award',
				criteria: 'most unique paints used in a single level.',
				ranking: ['Paints on Prism Pass', 'Paints on Soap Opera'],
			},
			{
				id: 'the-collaborator',
				concept: 69,
				title: 'The Collaborator',
				type: 'award',
				criteria: 'most collaborative level publications.',
				ranking: ['Collaborative publications', 'Collaborative publications'],
			},
			{
				id: 'the-crowd-pleaser',
				concept: 70,
				title: 'The Crowd Pleaser',
				type: 'award',
				criteria: 'most positive votes received across published levels.',
				ranking: ['Positive votes', 'Positive votes'],
			},
			{
				id: 'the-fan-favourite',
				concept: 71,
				title: 'The Fan Favourite',
				type: 'award',
				criteria: 'most `++` votes received.',
				ranking: ['Strong positive votes', 'Strong positive votes'],
			},
			{
				id: 'the-masterpiece',
				concept: 72,
				title: 'The Masterpiece',
				type: 'award',
				criteria:
					'highest-rated eligible published level, subject to minimum vote count. At least 100 votes.',
				ranking: [
					['Approval', 'percent'],
					['Approval', 'percent'],
				],
			},
		],
	},
	{
		id: 'community-awards',
		title: 'The community awards.',
		intro: 'For showing up, winning and cheering creators on.',
		theme: 'ink',
		art: 'podium',
		blocks: [
			{
				id: 'the-daily-champion',
				concept: 73,
				title: 'The Daily Champion',
				type: 'award',
				criteria: 'most Track of the Day victories.',
				ranking: ['Daily victories', 'Daily victories'],
			},
			{
				id: 'the-weekly-champion',
				concept: 74,
				title: 'The Weekly Champion',
				type: 'award',
				criteria: 'most Track of the Week victories.',
				ranking: ['Weekly victories', 'Weekly victories'],
			},
			{
				id: 'the-monthly-champion',
				concept: 75,
				title: 'The Monthly Champion',
				type: 'award',
				criteria: 'most Track of the Month victories.',
				ranking: ['Monthly victories', 'Monthly victories'],
			},
			{
				id: 'the-league-champion',
				concept: 76,
				title: 'The League Champion',
				type: 'award',
				criteria: 'strongest Super League performance.',
				ranking: ['Championship points', 'Championship points'],
			},
			{
				id: 'the-community-cheerleader',
				concept: 77,
				title: 'The Community Cheerleader',
				type: 'award',
				criteria: 'most positive level votes given.',
				ranking: ['Positive votes given', 'Positive votes given'],
			},
			{
				id: 'the-dedicated-competitor',
				concept: 78,
				title: 'The Dedicated Competitor',
				type: 'award',
				criteria: 'most eligible tournament participations.',
				ranking: ['Eligible entries', 'Eligible entries'],
			},
		],
	},
	{
		id: 'explore',
		title: 'Take another run.',
		intro: 'Open the rankings, tracks and runs behind the year.',
		theme: 'ice',
		art: 'none',
		blocks: [
			{
				id: 'community-hall-of-fame',
				concept: 79,
				title: 'Community Hall of Fame',
				type: 'ranking',
				ranking: ['Awards won', 'Awards won', 'Awards won'],
				metrics: ['Award groups', 'Individual awards'],
			},
			{
				id: 'explore-the-years-tracks',
				concept: 80,
				title: "Explore the Year's Tracks",
				type: 'preview',
				kind: 'tracks',
				items: [
					{
						panels: [
							{
								label: 'Track snapshot',
								metrics: [
									['Creator', 'text'],
									'Unique racers',
									'Records',
									['Approval', 'percent'],
								],
							},
							{
								label: 'Leaderboard',
								metrics: [
									['GravityWho', 'milliseconds'],
									['SoapRacer', 'milliseconds'],
									['IceFox', 'milliseconds'],
								],
							},
							{
								label: 'Record history',
								metrics: [
									['First personal best', 'milliseconds'],
									['Year-end personal best', 'milliseconds'],
								],
							},
						],
					},
				],
				playlist: 2,
			},
			{
				id: 'explore-the-years-players',
				concept: 81,
				title: "Explore the Year's Players",
				type: 'preview',
				kind: 'players',
				items: [
					{
						panels: [
							{
								label: 'Profile',
								metrics: [
									['Skill rank', 'rank'],
									'Levels played',
									'World Record claims',
								],
							},
							{
								label: 'Comparison',
								metrics: [
									['SoapRacer rank', 'rank'],
									['GravityWho rank', 'rank'],
									'Skill point gap',
								],
							},
						],
					},
				],
			},
			{
				id: 'relive-the-competitions',
				concept: 82,
				title: 'Relive the Competitions',
				type: 'preview',
				kind: 'events',
				items: [
					{
						panels: [
							{ label: 'Results', metrics: ['Competitors', ['Winner', 'text']] },
							{
								label: 'Featured tracks',
								metrics: [
									['Final', 'text'],
									['Qualifier', 'text'],
								],
							},
							{
								label: 'Standings',
								metrics: [
									['Winner', 'text'],
									['Second', 'text'],
									['Third', 'text'],
								],
							},
						],
						live: '/super-league',
					},
				],
			},
			{
				id: 'relive-the-best-runs',
				concept: 83,
				title: 'Relive the Best Runs',
				type: 'preview',
				kind: 'ghosts',
				items: [
					{
						panels: [
							{
								label: 'Run',
								metrics: [
									['Racer', 'text'],
									['Run time', 'milliseconds'],
									['Peak speed', 'km/h'],
								],
							},
						],
					},
				],
				replay: 11,
			},
		],
	},
	{
		id: 'recap',
		title: 'Keep rolling.',
		intro: 'The community year in one card.',
		theme: 'lime',
		art: 'track',
		blocks: [
			{
				id: 'the-year-unsoaped',
				concept: 84,
				title: 'The Year, Unsoaped',
				type: 'summary',
				metrics: [
					'Records',
					'Racers',
					'Tracks played',
					'Workshop uploads',
					'Community awards',
				],
			},
		],
	},
] satisfies ChapterCopy[]

const playerCopy = [
	{
		id: 'racing',
		title: 'You kept rolling.',
		intro: 'From your first run to your favourite track.',
		theme: 'lime',
		art: 'track',
		pinned: true,
		blocks: [
			{
				id: 'your-year-in-numbers',
				concept: 1,
				title: 'Your Year in Numbers',
				type: 'stats',
				metrics: [
					'Records',
					'Personal Best improvements',
					'World Record claims',
					'Tracks played',
				],
			},
			{
				id: 'your-first-race',
				concept: 2,
				title: 'Your First Race',
				type: 'stats',
				metrics: [
					['First run', 'date'],
					['Track', 'text'],
					['Time', 'milliseconds'],
				],
			},
			{
				id: 'your-final-race',
				concept: 3,
				title: 'Your Final Race',
				type: 'stats',
				metrics: [
					['Last run', 'date'],
					['Track', 'text'],
					['Time', 'milliseconds'],
				],
			},
			{
				id: 'a-year-behind-the-wheel',
				concept: 4,
				title: 'A Year Behind the Wheel',
				type: 'stats',
				metrics: [['Racing time', 'hours'], 'Equivalent days'],
			},
			{
				id: 'your-racing-calendar',
				concept: 5,
				title: 'Your Racing Calendar',
				type: 'chart',
				style: 'calendar',
				unit: 'count',
				points: [],
				metrics: ['Active days'],
			},
			{
				id: 'your-busiest-month',
				concept: 6,
				title: 'Your Busiest Month',
				type: 'chart',
				style: 'months',
				unit: 'count',
				points: [
					'Jan',
					'Feb',
					'Mar',
					'Apr',
					'May',
					'Jun',
					'Jul',
					'Aug',
					'Sep',
					'Oct',
					'Nov',
					'Dec',
				],
				metrics: [['Busiest month', 'text'], 'Records that month'],
			},
			{
				id: 'your-busiest-day',
				concept: 7,
				title: 'Your Busiest Day',
				type: 'stats',
				metrics: [['Busiest day', 'date'], 'Records that day'],
			},
			{
				id: 'your-racing-streak',
				concept: 8,
				title: 'Your Racing Streak',
				type: 'stats',
				metrics: ['Longest streak days', 'Active days'],
			},
			{
				id: 'your-favourite-racing-day',
				concept: 9,
				title: 'Your Favourite Racing Day',
				type: 'stats',
				metrics: [['Favourite day', 'text'], 'Records that weekday'],
			},
			{
				id: 'your-favourite-track',
				concept: 10,
				title: 'Your Favourite Track',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					'Records',
					['Best rank', 'rank'],
					['First PB', 'milliseconds'],
					['Final PB', 'milliseconds'],
				],
			},
			{
				id: 'always-another-track',
				concept: 11,
				title: 'Always Another Track',
				type: 'stats',
				metrics: ['Tracks played', 'First-time tracks', 'Creators discovered'],
			},
			{
				id: 'your-favourite-creator',
				concept: 12,
				title: 'Your Favourite Creator',
				type: 'stats',
				metrics: [['Creator', 'text'], 'Their levels played', 'Your runs on their levels'],
			},
			{
				id: 'your-year-on-year-growth',
				concept: 13,
				title: 'Your Year-on-Year Growth',
				type: 'comparison',
				metrics: [
					['Records growth', 'percent'],
					['Distance growth', 'percent'],
					['Apex medal growth', 'percent'],
					['Competition wins growth', 'percent'],
				],
			},
		],
	},
	{
		id: 'competition',
		title: 'Among the fastest.',
		intro: 'The places you climbed and the records you kept.',
		theme: 'violet',
		art: 'speed',
		blocks: [
			{
				id: 'climbing-the-ranks',
				concept: 14,
				title: 'Climbing the Ranks',
				type: 'chart',
				style: 'line',
				unit: 'count',
				points: ['Jan', 'Apr', 'Jul', 'Oct', 'Dec'],
				metrics: [
					['Starting skill rank', 'rank'],
					['Year-end skill rank', 'rank'],
					'Places gained',
				],
			},
			{
				id: 'your-rival',
				concept: 15,
				title: 'Your Rival',
				type: 'stats',
				metrics: [
					['Rival', 'text'],
					['Their rank', 'rank'],
					['Your rank', 'rank'],
					'Skill point gap',
				],
			},
			{
				id: 'your-most-valuable-personal-bests',
				concept: 16,
				title: 'Your Most Valuable Personal Bests',
				type: 'ranking',
				ranking: [
					'Skill points',
					'Skill points',
					'Skill points',
					'Skill points',
					'Skill points',
				],
			},
			{
				id: 'among-the-fastest',
				concept: 17,
				title: 'Among the Fastest',
				type: 'stats',
				metrics: ['Top 16', 'Top 5', 'Top 3', 'First place'],
			},
			{
				id: 'every-millisecond-matters',
				concept: 18,
				title: 'Every Millisecond Matters',
				type: 'stats',
				metrics: [['Time saved on PBs', 'milliseconds'], 'Improvements'],
			},
			{
				id: 'your-biggest-improvement',
				concept: 19,
				title: 'Your Biggest Improvement',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Time saved', 'milliseconds'],
					['Old PB', 'milliseconds'],
					['New PB', 'milliseconds'],
				],
			},
			{
				id: 'so-close',
				concept: 20,
				title: 'So Close',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Off World Record', 'milliseconds'],
				],
			},
			{
				id: 'your-greatest-comeback',
				concept: 21,
				title: 'Your Greatest Comeback',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Starting place', 'rank'],
					['Final place', 'rank'],
					'Places gained',
				],
			},
			{
				id: 'your-world-record-collection',
				concept: 22,
				title: 'Your World Record Collection',
				type: 'stats',
				metrics: ['World Record claims', 'Held at year end'],
			},
			{
				id: 'your-longest-reign',
				concept: 23,
				title: 'Your Longest Reign',
				type: 'stats',
				metrics: [['Track', 'text'], 'Reign days', ['Started', 'date']],
			},
		],
	},
	{
		id: 'medals',
		title: 'Your trophy cabinet.',
		intro: 'Every medal, from Bronze to exclusive Apex.',
		theme: 'ice',
		art: 'medals',
		blocks: [
			{
				id: 'your-trophy-cabinet',
				concept: 24,
				title: 'Your Trophy Cabinet',
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: ['Bronze', 'Silver', 'Gold', 'Author', 'Expert', 'Apex'],
			},
			{
				id: 'beyond-author-time',
				concept: 25,
				title: 'Beyond Author Time',
				type: 'stats',
				metrics: ['Expert medals', 'Apex medals', ['Top Apex percentile', 'percent']],
			},
			{
				id: 'in-a-league-of-your-own',
				concept: 26,
				title: 'In a League of Your Own',
				type: 'stats',
				metrics: ['Exclusive Apex medals'],
			},
			{
				id: 'your-apex-exclusivity-rate',
				concept: 27,
				title: 'Your Apex Exclusivity Rate',
				type: 'stats',
				metrics: [['Apex exclusivity', 'percent'], 'Exclusive', 'Apex earned'],
			},
			{
				id: 'your-longest-apex-reign',
				concept: 28,
				title: 'Your Longest Apex Reign',
				type: 'stats',
				metrics: [['Track', 'text'], 'Exclusive days'],
			},
			{
				id: 'untouchable',
				concept: 29,
				title: 'Untouchable',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Lead', 'milliseconds'],
					['Second place', 'text'],
				],
			},
			{
				id: 'your-closest-challenger',
				concept: 30,
				title: 'Your Closest Challenger',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Challenger', 'text'],
					['Time to Apex', 'milliseconds'],
				],
			},
			{
				id: 'your-adventure',
				concept: 31,
				title: 'Your Adventure',
				type: 'stats',
				metrics: ['Adventure levels', 'Series', 'Medals', ['Progress', 'percent']],
			},
			{
				id: 'your-strongest-percentiles',
				concept: 32,
				title: 'Your Strongest Percentiles',
				type: 'stats',
				metrics: [
					['Records top percentile', 'percent'],
					['Unique tracks top percentile', 'percent'],
					['Decorative blocks top percentile', 'percent'],
				],
			},
		],
	},
	{
		id: 'telemetry',
		title: 'We heard you coming.',
		intro: 'Your year in metres, milliseconds and horn presses.',
		theme: 'orange',
		art: 'speed',
		blocks: [
			{
				id: 'how-far-did-you-go',
				concept: 33,
				title: 'How Far Did You Go?',
				type: 'stats',
				metrics: [
					['Distance', 'km'],
					['Earth laps', 'ratio'],
					['Equivalent marathons', 'ratio'],
				],
			},
			{
				id: 'your-favourite-surface',
				concept: 34,
				title: 'Your Favourite Surface',
				type: 'chart',
				style: 'bars',
				unit: 'km',
				points: ['Concrete', 'Asphalt', 'Grass', 'Ice', 'Sand'],
				metrics: [
					['Favourite surface', 'text'],
					['Community concrete share', 'percent'],
					['Your concrete share', 'percent'],
				],
			},
			{
				id: 'your-driving-fingerprint',
				concept: 35,
				title: 'Your Driving Fingerprint',
				type: 'stats',
				metrics: [
					['Steering left', 'hours'],
					['Steering right', 'hours'],
					['Driving straight', 'hours'],
				],
			},
			{
				id: 'putting-on-the-brakes',
				concept: 36,
				title: 'Putting on the Brakes',
				type: 'stats',
				metrics: ['Brake presses', ['Braking', 'seconds'], 'Brake-free runs'],
			},
			{
				id: 'make-some-noise',
				concept: 37,
				title: 'Make Some Noise',
				type: 'stats',
				metrics: ['Horn presses', ['Honking', 'hours'], 'Horn-free runs'],
			},
			{
				id: 'four-wheels-are-optional',
				concept: 38,
				title: 'Four Wheels Are Optional',
				type: 'chart',
				style: 'wheels',
				unit: 'seconds',
				points: ['Airborne', 'One wheel', 'Two wheels', 'Three wheels', 'Four wheels'],
			},
			{
				id: 'defying-gravity',
				concept: 39,
				title: 'Defying Gravity',
				type: 'stats',
				metrics: [
					['Airborne time', 'hours'],
					['Top percentile', 'percent'],
				],
			},
			{
				id: 'your-need-for-speed',
				concept: 40,
				title: 'Your Need for Speed',
				type: 'stats',
				metrics: [
					['Peak speed', 'km/h'],
					['Fastest run', 'milliseconds'],
					['Track', 'text'],
				],
			},
		],
	},
	{
		id: 'creations',
		title: 'You built it. They raced it.',
		intro: 'The tracks you made and the players who made them their favourites.',
		theme: 'pink',
		art: 'track',
		creatorOnly: true,
		blocks: [
			{
				id: 'you-built-it-they-raced-it',
				concept: 41,
				title: 'You Built It. They Raced It.',
				type: 'stats',
				metrics: ['Publications', 'Collaborations', 'Unique racers reached'],
			},
			{
				id: 'your-creative-journey',
				concept: 42,
				title: 'Your Creative Journey',
				type: 'chart',
				style: 'months',
				unit: 'count',
				points: [
					'Jan',
					'Feb',
					'Mar',
					'Apr',
					'May',
					'Jun',
					'Jul',
					'Aug',
					'Sep',
					'Oct',
					'Nov',
					'Dec',
				],
				metrics: ['Previous-year publications', ['Year-on-year growth', 'percent']],
			},
			{
				id: 'your-building-legacy',
				concept: 43,
				title: 'Your Building Legacy',
				type: 'stats',
				metrics: [
					'Records on your tracks',
					['Racing time generated', 'hours'],
					['Distance by other racers', 'km'],
				],
			},
			{
				id: 'your-fan-favourite',
				concept: 44,
				title: 'Your Fan Favourite',
				type: 'stats',
				metrics: [['Track', 'text'], 'Unique racers'],
			},
			{
				id: 'your-most-replayed-creation',
				concept: 45,
				title: 'Your Most Replayed Creation',
				type: 'stats',
				metrics: [['Track', 'text'], 'Records'],
			},
			{
				id: 'your-highest-rated-creation',
				concept: 46,
				title: 'Your Highest-Rated Creation',
				type: 'stats',
				metrics: [['Track', 'text'], ['Approval', 'percent'], 'Votes'],
			},
			{
				id: 'a-little-love-goes-a-long-way',
				concept: 47,
				title: 'A Little Love Goes a Long Way',
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: ['--', '-', '+', '++'],
				metrics: ['Votes received', ['Approval', 'percent']],
			},
			{
				id: 'your-competitive-creations',
				concept: 48,
				title: 'Your Competitive Creations',
				type: 'stats',
				metrics: ['Featured tracks', ['Most featured', 'text'], 'Appearances'],
			},
			{
				id: 'your-unbeaten-author-times',
				concept: 49,
				title: 'Your Unbeaten Author Times',
				type: 'stats',
				metrics: [
					'Unbeaten Author Times',
					['Closest challenger', 'text'],
					['Gap', 'milliseconds'],
				],
			},
		],
	},
	{
		id: 'building',
		title: 'You built a world.',
		intro: 'A closer look at your blocks, palette and building style.',
		theme: 'ice',
		art: 'blocks',
		pinned: true,
		creatorOnly: true,
		blocks: [
			{
				id: 'brick-by-brick',
				concept: 50,
				title: 'Brick by Brick',
				type: 'stats',
				metrics: ['Published blocks', ['Top builders percentile', 'percent']],
			},
			{
				id: 'your-building-scale',
				concept: 51,
				title: 'Your Building Scale',
				type: 'comparison',
				metrics: ['Mean blocks', 'Median blocks', 'Community mean', 'Community median'],
			},
			{
				id: 'your-biggest-creation',
				concept: 52,
				title: 'Your Biggest Creation',
				type: 'stats',
				metrics: [['Track', 'text'], 'Blocks'],
			},
			{
				id: 'less-is-more',
				concept: 53,
				title: 'Less Is More',
				type: 'stats',
				metrics: [['Track', 'text'], 'Blocks'],
			},
			{
				id: 'your-favourite-block',
				concept: 54,
				title: 'Your Favourite Block',
				type: 'stats',
				metrics: [['Block', 'text'], 'Placements'],
			},
			{
				id: 'your-signature-block',
				concept: 55,
				title: 'Your Signature Block',
				type: 'stats',
				metrics: [
					['Signature block', 'text'],
					'Placements',
					['Community usage multiple', 'ratio'],
				],
			},
			{
				id: 'your-toolbox',
				concept: 56,
				title: 'Your Toolbox',
				type: 'stats',
				metrics: ['Distinct block types', ['Catalogue coverage', 'percent']],
			},
			{
				id: 'your-signature-paint',
				concept: 57,
				title: 'Your Signature Paint',
				type: 'stats',
				metrics: [
					['Signature paint', 'text'],
					['Share', 'percent'],
				],
			},
			{
				id: 'your-colour-palette',
				concept: 58,
				title: 'Your Colour Palette',
				type: 'chart',
				style: 'paints',
				unit: 'percent',
				points: ['Purple', 'Concrete', 'Ice', 'Orange', 'Yellow', 'Other'],
				metrics: ['Distinct paints'],
			},
			{
				id: 'your-favourite-combination',
				concept: 59,
				title: 'Your Favourite Combination',
				type: 'stats',
				metrics: [['Combination', 'text'], 'Placements'],
			},
			{
				id: 'your-most-diverse-creation',
				concept: 60,
				title: 'Your Most Diverse Creation',
				type: 'stats',
				metrics: [['Track', 'text'], 'Block types', 'Paints'],
			},
			{
				id: 'your-decorative-touch',
				concept: 61,
				title: 'Your Decorative Touch',
				type: 'stats',
				metrics: ['Decorative blocks', ['Share', 'percent']],
			},
			{
				id: 'your-checkpoints',
				concept: 62,
				title: 'Your Checkpoints',
				type: 'stats',
				metrics: ['Checkpoints', ['Average per track', 'ratio']],
			},
			{
				id: 'your-inner-engineer',
				concept: 63,
				title: 'Your Inner Engineer',
				type: 'stats',
				metrics: ['Logic blocks', 'Tracks using logic', ['Most complex', 'text']],
			},
			{
				id: 'your-building-efficiency',
				concept: 64,
				title: 'Your Building Efficiency',
				type: 'stats',
				metrics: [
					['Positive votes per 100 blocks', 'ratio'],
					['Unique racers per 100 blocks', 'ratio'],
					['Racing hours per 100 blocks', 'ratio'],
				],
			},
			{
				id: 'your-building-style',
				concept: 65,
				title: 'Your Building Style',
				type: 'stats',
				metrics: [
					['Building style', 'text'],
					['Decorative share', 'percent'],
				],
			},
		],
	},
	{
		id: 'voting',
		title: 'You spread the love.',
		intro: 'The creators and tracks you supported.',
		theme: 'lime',
		art: 'none',
		blocks: [
			{
				id: 'supporting-the-builders',
				concept: 66,
				title: 'Supporting the Builders',
				type: 'stats',
				metrics: ['Votes given', 'Positive votes'],
			},
			{
				id: 'your-voting-fingerprint',
				concept: 67,
				title: 'Your Voting Fingerprint',
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: ['--', '-', '+', '++'],
				metrics: ['Votes given'],
			},
			{
				id: 'your-favourite-supported-creator',
				concept: 68,
				title: 'Your Favourite Supported Creator',
				type: 'stats',
				metrics: [['Creator', 'text'], 'Positive votes given'],
			},
			{
				id: 'spreading-the-love',
				concept: 69,
				title: 'Spreading the Love',
				type: 'stats',
				metrics: ['Tracks with positive votes', 'Creators supported'],
			},
		],
	},
	{
		id: 'events',
		title: 'Made for competition.',
		intro: 'Your strongest moments on the big stage.',
		theme: 'violet',
		art: 'podium',
		blocks: [
			{
				id: 'your-competitive-year',
				concept: 70,
				title: 'Your Competitive Year',
				type: 'stats',
				metrics: ['Tournament entries', 'Victories', 'Podiums', 'Competition tracks'],
			},
			{
				id: 'your-super-league-journey',
				concept: 71,
				title: 'Your Super League Journey',
				type: 'stats',
				metrics: [
					'Super League rounds',
					'Total points',
					['Championship place', 'rank'],
					['Participation', 'text'],
				],
			},
			{
				id: 'your-super-league-highlights',
				concept: 72,
				title: 'Your Super League Highlights',
				type: 'stats',
				metrics: [
					['Best round place', 'rank'],
					['Average place', 'rank'],
					'Victories',
					'Podiums',
				],
			},
			{
				id: 'your-level-contest-journey',
				concept: 73,
				title: 'Your Level Contest Journey',
				type: 'stats',
				metrics: ['Submissions', 'Collaborations', 'Selected tracks', 'Community votes'],
			},
			{
				id: 'your-level-contest-awards',
				concept: 74,
				title: 'Your Level Contest Awards',
				type: 'stats',
				metrics: ['Track Layout awards', 'Decoration awards', ['Winning track', 'text']],
			},
			{
				id: 'your-track-of-the-day-journey',
				concept: 75,
				title: 'Your Track of the Day Journey',
				type: 'stats',
				metrics: [
					'Entries',
					'Wins',
					'Podiums',
					['Best place', 'rank'],
					['Average place', 'rank'],
					'Points',
					'Streak',
				],
			},
			{
				id: 'your-track-of-the-week-journey',
				concept: 76,
				title: 'Your Track of the Week Journey',
				type: 'stats',
				metrics: [
					'Entries',
					'Wins',
					'Podiums',
					['Best place', 'rank'],
					['Average place', 'rank'],
					'Points',
					'Streak',
				],
			},
			{
				id: 'your-track-of-the-month-journey',
				concept: 77,
				title: 'Your Track of the Month Journey',
				type: 'stats',
				metrics: [
					'Entries',
					'Wins',
					'Podiums',
					['Best place', 'rank'],
					['Average place', 'rank'],
					'Points',
					'Streak',
				],
			},
			{
				id: 'your-finest-competitive-moment',
				concept: 78,
				title: 'Your Finest Competitive Moment',
				type: 'stats',
				metrics: [
					['Closest victory', 'milliseconds'],
					['Event', 'text'],
					['Track', 'text'],
				],
			},
			{
				id: 'your-tournament-progression',
				concept: 79,
				title: 'Your Tournament Progression',
				type: 'chart',
				style: 'line',
				unit: 'count',
				points: ['Jan', 'Apr', 'Jul', 'Oct', 'Dec'],
				metrics: [
					['First event rank', 'rank'],
					['Final event rank', 'rank'],
					'Places gained',
				],
			},
		],
	},
	{
		id: 'awards',
		title: 'You left your mark.',
		intro: 'Your wins, podiums and nearest misses.',
		theme: 'ink',
		art: 'podium',
		pinned: true,
		blocks: [
			{
				id: 'your-community-awards',
				concept: 80,
				title: 'Your Community Awards',
				type: 'ranking',
				ranking: [
					'Decorative blocks',
					'Unique tracks',
					'Positive votes',
					'Strong positive votes',
					['Track', 'text'],
				],
				metrics: ['Awards won'],
			},
			{
				id: 'your-podium-finishes',
				concept: 81,
				title: 'Your Podium Finishes',
				type: 'ranking',
				ranking: ['Distinct paints', ['Usage multiple', 'ratio'], 'Exclusive medals'],
				metrics: ['Second places', 'Third places'],
			},
			{
				id: 'your-near-misses',
				concept: 82,
				title: 'Your Near Misses',
				type: 'ranking',
				ranking: ['Published blocks'],
				metrics: [['Master Builder place', 'rank'], 'Blocks short of podium'],
			},
			{
				id: 'your-hall-of-fame-placements',
				concept: 83,
				title: 'Your Hall of Fame Placements',
				type: 'ranking',
				ranking: ['Published blocks', 'Logic blocks'],
				metrics: [
					['Master Builder place', 'rank'],
					['The Engineer place', 'rank'],
					['Top decoration percentile', 'percent'],
				],
			},
			{
				id: 'your-award-trophy-cabinet',
				concept: 84,
				title: 'Your Award Trophy Cabinet',
				type: 'award',
				criteria:
					'Recognises the most decorative blocks used across eligible Workshop publications.',
				description: 'Your award snapshot, with the original community criteria.',
				ranking: ['Decorative blocks', 'Decorative blocks'],
			},
		],
	},
	{
		id: 'personality',
		title: 'The Explorer.',
		intro: 'There is always another track waiting to be discovered.',
		theme: 'orange',
		art: 'track',
		blocks: [
			{
				id: 'your-racing-personality',
				concept: 85,
				title: 'Your Racing Personality',
				type: 'stats',
				metrics: [['Racing personality', 'text'], 'Unique tracks', 'Creators discovered'],
			},
			{
				id: 'your-creator-personality',
				concept: 86,
				title: 'Your Creator Personality',
				type: 'stats',
				creatorOnly: true,
				metrics: [['Creator personality', 'text'], 'Decorative blocks'],
			},
			{
				id: 'what-makes-you-unique',
				concept: 87,
				title: 'What Makes You Unique',
				type: 'stats',
				metrics: ['Brake-free runs', 'Distinct collaborators', 'Exclusive Apex medals'],
			},
			{
				id: 'your-year-compared',
				concept: 88,
				title: 'Your Year Compared',
				type: 'comparison',
				metrics: [
					['Racing hours vs typical eligible racer', 'ratio'],
					['Blocks vs average creator', 'ratio'],
					['Unique tracks vs community median', 'ratio'],
				],
			},
		],
	},
	{
		id: 'explore',
		title: 'Run it back.',
		intro: 'Open your favourite tracks, rivals, events and replays.',
		theme: 'ice',
		art: 'none',
		blocks: [
			{
				id: 'explore-your-tracks',
				concept: 89,
				title: 'Explore Your Tracks',
				type: 'preview',
				kind: 'tracks',
				items: [
					{
						panels: [
							{
								label: 'Track snapshot',
								metrics: [
									'Your records',
									['Your rank', 'rank'],
									['Your best time', 'milliseconds'],
								],
							},
							{
								label: 'Leaderboard',
								metrics: [
									['GravityWho', 'milliseconds'],
									['SoapRacer', 'milliseconds'],
									['IceFox', 'milliseconds'],
								],
							},
							{
								label: 'Record history',
								metrics: [
									['First personal best', 'milliseconds'],
									['Year-end personal best', 'milliseconds'],
								],
							},
						],
					},
				],
				playlist: 2,
			},
			{
				id: 'explore-your-creations',
				concept: 90,
				title: 'Explore Your Creations',
				type: 'preview',
				kind: 'tracks',
				creatorOnly: true,
				items: [
					{
						panels: [
							{
								label: 'Track snapshot',
								metrics: [
									'Publications',
									['Approval', 'percent'],
									'Decorative blocks',
								],
							},
							{
								label: 'Leaderboard',
								metrics: [
									['GravityWho', 'milliseconds'],
									['SoapRacer', 'milliseconds'],
									['IceFox', 'milliseconds'],
								],
							},
							{
								label: 'Record history',
								metrics: [
									['First personal best', 'milliseconds'],
									['Year-end personal best', 'milliseconds'],
								],
							},
						],
					},
				],
				playlist: 2,
			},
			{
				id: 'explore-your-rivals',
				concept: 91,
				title: 'Explore Your Rivals',
				type: 'preview',
				kind: 'players',
				items: [
					{
						panels: [
							{
								label: 'Profile',
								metrics: [
									['Their rank', 'rank'],
									['Your rank', 'rank'],
									'Difference',
								],
							},
							{
								label: 'Comparison',
								metrics: [
									['SoapRacer rank', 'rank'],
									['GravityWho rank', 'rank'],
									'Skill point gap',
								],
							},
						],
					},
				],
			},
			{
				id: 'relive-your-competitions',
				concept: 92,
				title: 'Relive Your Competitions',
				type: 'preview',
				kind: 'events',
				items: [
					{
						panels: [
							{ label: 'Results', metrics: ['Entries', 'Wins', 'Podiums'] },
							{
								label: 'Featured tracks',
								metrics: [
									['Final', 'text'],
									['Qualifier', 'text'],
								],
							},
							{
								label: 'Standings',
								metrics: [
									['Winner', 'text'],
									['Second', 'text'],
									['Third', 'text'],
								],
							},
						],
						live: '/totd',
					},
				],
			},
			{
				id: 'relive-your-best-runs',
				concept: 93,
				title: 'Relive Your Best Runs',
				type: 'preview',
				kind: 'ghosts',
				items: [
					{
						panels: [
							{
								label: 'Run',
								metrics: [
									['Racer', 'text'],
									['Run time', 'milliseconds'],
									['Peak speed', 'km/h'],
								],
							},
						],
					},
				],
				replay: 11,
			},
		],
	},
	{
		id: 'recap',
		title: 'Your year, unsoaped.',
		intro: 'Share your year in one card.',
		theme: 'lime',
		art: 'track',
		blocks: [
			{
				id: 'your-year-unsoaped',
				concept: 94,
				title: 'Your Year, Unsoaped',
				type: 'summary',
				metrics: [
					'Tracks played',
					'Records',
					'Apex medals',
					'Awards',
					['Top percentile', 'percent'],
					['Personality', 'text'],
				],
			},
		],
	},
] satisfies ChapterCopy[]

export function presentUnsoaped(snapshot: UnsoapedSnapshot) {
	const { community, player } = snapshot
	return storyViewSchema.parse({
		community: {
			schemaVersion: community.schemaVersion,
			year: community.year,
			story: 'community',
			chapters: chapters(communityCopy, community),
		},
		player: {
			schemaVersion: player.schemaVersion,
			year: player.year,
			story: 'player',
			chapters: chapters(playerCopy, player),
			player: {
				name: entity(player.steamId),
				steamId: player.steamId,
				eligiblePublications: player.eligiblePublications,
			},
		},
	})
}

export const unsoapedFixture = presentUnsoaped(unsoapedSnapshot)
