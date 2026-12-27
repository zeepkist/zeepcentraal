import { formatAwardMetric, formatMetric } from './format'
import type { UnsoapedBlock, UnsoapedChapter, UnsoapedMetric, UnsoapedStory } from './story-schema'

// Concepts are stable across translated titles, seasonal splits and archived editions.
// Keep these scoped to the chapter: some numbers recur in other chapters.
type Beat = [concepts: number[], line: string, shape: 'road' | 'peak' | 'pulse' | 'steps' | 'wave']
type Script = Record<string, Beat[]>

const community: Script = {
	racing: [
		[[1, 2], 'How many of us took the start?', 'road'],
		[[3, 4, 5], 'Save a millisecond. Now add them all up.', 'pulse'],
		[[6, 7, 8], 'When was the grid busiest?', 'wave'],
	],
	telemetry: [
		[[9, 10, 11], 'Different roads. Same urge to honk.', 'wave'],
		[[12, 13], 'What happened behind the wheel?', 'road'],
		[[14], 'And how fast did we go?', 'peak'],
	],
	medals: [
		[[15], 'How high did we climb?', 'peak'],
		[[19], 'The climb goes beyond Author.', 'steps'],
	],
	workshop: [
		[[20, 21], 'How many creators built the levels we raced?', 'steps'],
		[[22, 23], 'Meet the people behind the finish lines.', 'wave'],
	],
	building: [
		[[24, 25, 27], 'What goes into a level?', 'steps'],
		[[28, 29, 30, 31], 'Add colour. Then find a route through it.', 'wave'],
		[[32, 26], 'Some blocks do more than hold up the road.', 'pulse'],
	],
	competitions: [
		[[33, 34, 35, 36], 'A place on the grid starts with a level.', 'road'],
		[[37, 38, 39], 'New level. Another shot at the top.', 'steps'],
		[[40], 'How close was the closest win?', 'pulse'],
	],
	'racing-awards': [
		[[41, 42, 43, 44, 45, 50], 'Speed was only one way to stand out.', 'road'],
		[[48, 46, 47, 49], 'Who set the pace and who held on?', 'peak'],
	],
	'driving-awards': [
		[[51, 55, 52, 53], 'Some took flight. Others made noise.', 'wave'],
		[[54, 56, 57], 'Every surface has its specialists.', 'road'],
	],
	'building-awards': [
		[[58, 59, 60, 61, 64, 68, 62], 'How much can you build with one block?', 'steps'],
		[[63, 70, 71, 72], 'What makes a level worth coming back to?', 'pulse'],
	],
	'community-awards': [
		[[73, 74, 75, 76, 78, 77], 'Who kept showing up?', 'steps'],
		[[79], 'Put those names together.', 'peak'],
	],
	explore: [
		[[80], 'Which one would you race again?', 'road'],
		[[83], 'Watch how the fastest runs unfolded.', 'wave'],
	],
	recap: [[[84], 'One year on the same grid.', 'road']],
}

const player: Script = {
	racing: [
		[[2, 3, 1, 5], 'Remember your first race this year?', 'road'],
		[[4, 6, 9, 8, 7], 'When did you race?', 'pulse'],
		[[10, 12, 13], 'Which levels brought you back?', 'wave'],
	],
	competition: [
		[[14, 15, 18, 16, 19], 'How did you climb the ranks?', 'pulse'],
		[[20, 21, 23, 22], 'Getting there is one thing. Staying there is another.', 'steps'],
	],
	medals: [
		[[24, 25, 27], 'Which medals made it home?', 'peak'],
		[[28, 29, 30, 31], 'How far did you get?', 'steps'],
	],
	telemetry: [
		[[33, 34, 35, 36, 37], 'How far did you drive?', 'road'],
		[[38, 39, 40], 'What happened at speed?', 'wave'],
	],
	creations: [
		[[41, 45, 46, 44], 'What happened after you hit publish?', 'pulse'],
		[[42, 43, 47, 48, 49], 'What did your levels leave behind?', 'peak'],
	],
	building: [
		[[54, 51, 52, 53, 55, 56], 'What went into your levels?', 'steps'],
		[[57, 58, 59, 60, 61], 'Your signature, in colour.', 'wave'],
		[[62, 63, 64, 65], 'Follow the checkpoints. Look behind the scenes.', 'pulse'],
	],
	voting: [
		[[71, 67], 'What earned your vote?', 'pulse'],
		[[68, 69], 'Who kept winning you over?', 'steps'],
	],
	events: [
		[[70, 71, 72], 'Where did you make the grid?', 'road'],
		[[73, 74], 'What did the community make of your entries?', 'wave'],
		[[75, 76, 77, 78], 'How did you finish in the tournaments?', 'peak'],
	],
	personality: [
		[[87], 'How did you stack up in each award?', 'steps'],
		[[88], 'Now compare your year with the community.', 'wave'],
	],
	awards: [
		[[80, 81], 'How did you finish in the community awards?', 'peak'],
		[[82], 'Sometimes it comes down to a single place.', 'steps'],
	],
	recap: [[[94], 'Your year on the grid.', 'road']],
}

export function storyScenes(kind: UnsoapedStory['story'], chapter: UnsoapedChapter) {
	const script = (kind === 'player' ? player : community)[chapter.id] ?? []
	const remaining = new Set(chapter.blocks)
	const year = chapter.blocks.find((b) => b.id === 'your-year-in-numbers')
	const creations = chapter.blocks.find((b) => b.id === 'you-built-it-they-raced-it')
	const medals = chapter.blocks.find((b) => b.id === 'your-trophy-cabinet')
	const repeated = new Set<UnsoapedMetric>()
	for (const block of chapter.blocks) {
		if (block.type !== 'stats') continue
		for (const metric of block.metrics) {
			if (
				block.id === 'your-building-legacy' &&
				creations?.type === 'stats' &&
				creations.metrics.some((m) => m.label === metric.label && m.value === metric.value)
			)
				repeated.add(metric)
			if (
				block.id === 'a-year-behind-the-wheel' &&
				year?.type === 'stats' &&
				year.metrics.some((m) => m.label === metric.label && m.value === metric.value)
			)
				repeated.add(metric)
			if (
				block.id === 'beyond-author-time' &&
				medals?.type === 'chart' &&
				medals.points.some(
					(p) => metric.label === p.label + ' medals' && p.value === metric.value,
				)
			)
				repeated.add(metric)
		}
	}
	const scenes = script.flatMap(([concepts, line, shape]) => {
		const blocks = chapter.blocks.filter(
			(block) => concepts.includes(block.concept) && remaining.delete(block),
		)
		if (!blocks.length) return []
		// Keep season pairs and percentile-sorted award groups in their original order.
		if (chapter.id === 'racing' && kind === 'player' && concepts.includes(2))
			blocks.sort((a, b) => concepts.indexOf(a.concept) - concepts.indexOf(b.concept))
		return [{ line, shape, blocks }]
	})
	// Future editions can add metrics before the client knows their choreography.
	if (remaining.size) scenes.push({ line: chapter.intro, shape: 'road', blocks: [...remaining] })
	return scenes.map((scene) => {
		const highlight = sceneHighlight(scene.blocks, repeated)
		const blocks = scene.blocks.flatMap<UnsoapedBlock>((block) => {
			// Keep the winning margin alongside its event and level.
			if (block.id === 'your-finest-competitive-moment') return [block]
			if (!('metrics' in block) || !block.metrics) return [block]
			const metrics = block.metrics.filter(
				(m) => !highlight?.promoted.has(m) && !repeated.has(m),
			)
			if (metrics.length === block.metrics.length) return [block]
			if (!metrics.length && (block.type === 'stats' || block.type === 'comparison'))
				return []
			if (
				!metrics.length &&
				(block.type === 'chart' || block.type === 'ranking' || block.type === 'preview')
			)
				return [{ ...block, metrics: undefined }]
			return [{ ...block, metrics }]
		})
		return {
			...scene,
			key: scene.blocks[0]?.id,
			highlight,
			blocks,
			line:
				highlight?.question ??
				(!highlight && scene.blocks.some((block) => block.id === 'gravity-had-other-plans')
					? 'How much time did we spend on four wheels?'
					: scene.line),
		}
	})
}

// Prefer a detail that answers the scene's question. Never infer a result from a missing field.
const captions: Record<string, [string, string, string?]> = {
	'the-year-in-numbers': ['Active players', 'racers took the start.', 'racer took the start.'],
	'every-millisecond-counts': ['Time saved', 'saved across personal bests.'],
	'a-year-that-never-stood-still': ['Busiest month', 'was our busiest month.'],
	'the-sound-of-zeepkist': ['Horn presses', 'honks on the way down.', 'honk on the way down.'],
	'left-or-right': ['Driving straight', 'spent driving straight.'],
	'built-for-speed': ['Peak speed', 'at the very top of the speedometer.'],
	'adventure-awaits': ['Apex medals', 'Apex medals earned.', 'Apex medal earned.'],
	'a-world-built-by-you': ['Creators', 'creators published levels.', 'creator published levels.'],
	'the-builders-felt-the-love': ['Votes cast', 'votes cast.', 'vote cast.'],
	'block-by-block': ['Blocks placed', 'blocks placed.', 'block placed.'],
	'a-year-in-colour': ['Unique paints', 'different paints used.', 'paint used.'],
	'powered-by-logic': ['Logic blocks', 'logic blocks wired in.', 'logic block wired in.'],
	'the-big-stage': [
		'Unique competitors',
		'competitors joined Super League.',
		'competitor joined Super League.',
	],
	'down-to-the-millisecond': ['Closest victory', 'separated first and second.'],
	'community-hall-of-fame': ['Individual awards', 'individual awards.', 'individual award.'],
	'your-first-race': ['First run', 'was your first race of the year.'],
	'your-year-in-numbers': [
		'Levels played',
		'levels under your wheels.',
		'level under your wheels.',
	],
	'a-year-behind-the-wheel': ['Active days', 'days spent racing.', 'day spent racing.'],
	'your-favourite-creator': [
		'Their levels played',
		'levels by your favourite creator.',
		'level by your favourite creator.',
	],
	'every-millisecond-matters': ['Time saved on PBs', 'shaved off your times.'],
	'your-longest-reign': ['Reign days', 'days at the top.', 'day at the top.'],
	'beyond-author-time': [
		'Apex medals',
		'Apex medals in your cabinet.',
		'Apex medal in your cabinet.',
	],
	'your-longest-apex-reign': [
		'Exclusive days',
		'days with Apex all to yourself.',
		'day with Apex all to yourself.',
	],
	'how-far-did-you-go': ['Distance', 'travelled this year.'],
	'defying-gravity': ['Airborne time', 'with no wheels on the ground.'],
	'you-built-it-they-raced-it': [
		'Records on your levels',
		'records set on your levels.',
		'record set on your levels.',
	],
	'your-competitive-creations': [
		'Appearances',
		'competition appearances.',
		'competition appearance.',
	],
	'your-biggest-creation': [
		'Blocks',
		'blocks in your biggest level.',
		'block in your biggest level.',
	],
	'your-colour-palette': ['Distinct paints', 'paints in your palette.', 'paint in your palette.'],
	'your-checkpoints': ['Checkpoints', 'checkpoints to pass.', 'checkpoint to pass.'],
	'your-contest-votes': ['Votes cast', 'contest votes cast.', 'contest vote cast.'],
	'your-competitive-year': ['Tournament entries', 'tournament entries.', 'tournament entry.'],
	'your-level-contest-journey': ['Submissions', 'contest submissions.', 'contest submission.'],
	'your-finest-competitive-moment': ['Closest victory', 'was your narrowest victory.'],
	'your-community-awards': ['Awards won', 'community awards won.', 'community award won.'],
}

const questions: Record<string, string> = {
	'left-or-right': 'How long did we spend not steering?',
	'your-longest-apex-reign': 'How long did you hold Apex alone?',
	'your-contest-votes': 'How many times did you vote in contests?',
	'your-biggest-creation': 'How big was your biggest level?',
	'every-millisecond-matters': 'How much time did you save on personal bests?',
	'defying-gravity': 'How long were you airborne?',
	'a-year-behind-the-wheel': 'How many days did you race?',
	'your-first-race': 'When did you race for the first time this year?',
	'your-year-in-numbers': 'How many levels did you race?',
	'your-favourite-creator': 'How many levels did you race by your favourite creator?',
	'your-longest-reign': 'How long did your longest reign last?',
	'your-competitive-creations': 'How often did your levels appear in competitions?',
	'your-finest-competitive-moment': 'How close was your closest win?',
	'your-level-contest-journey': 'How many levels did you submit?',
	'your-competitive-year': 'How often did you enter a tournament?',
	'your-community-awards': 'How many community awards did you win?',
	'the-builders-felt-the-love': 'How many votes did the community cast?',
	'the-big-stage': 'How many racers entered Super League?',
	'your-checkpoints': 'How many checkpoints did you place?',
}

function sceneHighlight(blocks: UnsoapedBlock[], repeated: Set<UnsoapedMetric>) {
	const standings = blocks.flatMap((block) => {
		if (!block.awardGroup || block.type !== 'stats') return []
		const percentile = block.metrics[1]
		return percentile?.unit === 'percent' && percentile.value > 0
			? [{ title: block.title, percentile }]
			: []
	})
	const best = Math.min(...standings.map((item) => item.percentile.value))
	const leaders = standings.filter((item) => item.percentile.value === best)
	if (leaders[0])
		return {
			value: formatAwardMetric(leaders[0].percentile, true),
			label: new Intl.ListFormat('en-GB').format(leaders.map((item) => item.title)),
			count: undefined,
			promoted: new Set<UnsoapedMetric>(leaders.map((item) => item.percentile)),
			question: 'Which awards put you closest to the top?',
		}

	for (const block of blocks) {
		const caption = captions[block.id]
		if (!caption || !('metrics' in block)) continue
		const metric = block.metrics?.find((item) => item.label === caption[0])
		if (!metric || repeated.has(metric) || metric.value === 0) continue
		return {
			value: formatMetric(metric),
			promoted: new Set<UnsoapedMetric>([metric]),
			question: questions[block.id],
			label: metric.value === 1 && caption[2] ? caption[2] : caption[1],
			count: metric.unit === 'count' ? metric.value : undefined,
		}
	}
}
