const formats = {
	totd: { label: 'Day', periodMonths: 1, slug: '2026-12-16', opens: '17 Dec', competitors: 64, track: 0,
		past: ['2026-12-15', '2026-12-14', '2026-12-13', '2026-12-12', '2026-12-11', '2026-12-10'] },
	totw: { label: 'Week', periodMonths: 3, slug: '2026-w51', opens: '21 Dec', competitors: 108, track: 1,
		past: ['2026-w50', '2026-w49', '2026-w48', '2026-w47', '2026-w46', '2026-w45'] },
	totm: { label: 'Month', periodMonths: 12, slug: '2026-12', opens: '1 Jan', competitors: 132, track: 2,
		past: ['2026-11', '2026-10', '2026-09', '2026-08', '2026-07', '2026-06'] },
};

const previewDate = new Date('2026-12-16T06:10:00Z');
const previewOpenedAt = performance.now();
const calendarDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const calendarMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const quarterNames = ['Winter', 'Spring', 'Summer', 'Autumn'];

const tracks = [
	{ name: 'Copperline Canyon', author: 'Nettle', art: 'canyon' },
	{ name: 'Reservoir Run', author: 'Juniper', art: 'reservoir' },
	{ name: 'Violet Switchback', author: 'Driftwood', art: 'violet' },
	{ name: 'The Long Descent', author: 'Harbor', art: 'reservoir' },
	{ name: 'Redrock Passage', author: 'Nettle', art: 'canyon' },
	{ name: 'After Dusk', author: 'Juniper', art: 'violet' },
];

const players = ['ApexMoth', 'Pinecone', 'Overbank', 'Cobalt', 'Switchleaf', 'PebbleDash', 'Spoke', 'Mossline'];
const points = [1000, 960, 922, 886, 850, 816, 784, 752];
const offsets = [0, 137, 265, 450, 638, 721, 989, 1230];
const recordAgeMinutes = [480, 5, 130, 11, 46, 190, 19, 84];
const dailyRecordAgeMinutes = [8, 5, 1, 6, 7, 2, 9, 3];

const stage = document.getElementById('stage');
const tournamentTitle = document.getElementById('tournament-title');
const formatNav = document.getElementById('formats');
const viewNav = document.getElementById('views');
const theme = document.getElementById('theme');
const scenario = document.getElementById('scenario');
const previewSignedIn = document.getElementById('preview-signed-in');
const previewHasTime = document.getElementById('preview-has-time');
const dialog = document.getElementById('level-dialog');

function eventLabel(slug) {
	if (slug.includes('-w')) return 'Week ' + Number(slug.slice(-2)) + ' · ' + slug.slice(0, 4);
	const monthly = slug.length === 7;
	const date = new Date(monthly ? slug + '-01T00:00:00Z' : slug + 'T00:00:00Z');
	const options = { month: 'short', year: 'numeric', timeZone: 'UTC' };
	if (!monthly) options.day = 'numeric';
	return new Intl.DateTimeFormat('en-GB', options).format(date);
}

function archiveEvents(format) {
	return format.past.map((slug, index) => ({
		...tracks[(format.track + index + 1) % tracks.length],
		slug,
		competitors: format.competitors - 4 - index * 3,
		seed: format.track + index + 1,
		end: archiveDeadline(slug),
	}));
}

function eventEndDate(slug) {
	const weekly = slug.includes('-w');
	const monthly = slug.length === 7;
	const date = new Date(monthly ? slug + '-01T06:00:00Z' : weekly ? slug.slice(0, 4) + '-01-04T06:00:00Z' : slug + 'T06:00:00Z');
	if (monthly) date.setUTCMonth(date.getUTCMonth() + 1);
	else if (weekly) date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7 + Number(slug.slice(-2)) * 7);
	else date.setUTCDate(date.getUTCDate() + 1);
	return date;
}

function archiveDeadline(slug) {
	return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(eventEndDate(slug));
}

function seasonEventSlug(date, format) {
	if (format.label === 'Day') return date.toISOString().slice(0, 10);
	if (format.label === 'Month') return date.toISOString().slice(0, 7);
	const thursday = new Date(date);
	thursday.setUTCDate(date.getUTCDate() + 3);
	const year = thursday.getUTCFullYear();
	const week = Math.ceil(((thursday - Date.UTC(year, 0, 1, 6)) / 86_400_000 + 1) / 7);
	return year + '-w' + String(week).padStart(2, '0');
}

function seasonEvents(format, start, end, live) {
	const archive = archiveEvents(format);
	const date = new Date(start);
	date.setUTCHours(6);
	const weekly = format.label === 'Week';
	if (weekly) date.setUTCDate(date.getUTCDate() + (8 - date.getUTCDay()) % 7);
	const events = [];
	while (date <= end) {
		const slug = seasonEventSlug(date, format);
		const seed = Math.floor(date.getTime() / 86_400_000);
		if (format.label === 'Month') date.setUTCMonth(date.getUTCMonth() + 1);
		else date.setUTCDate(date.getUTCDate() + (weekly ? 7 : 1));
		if (live && date > previewDate) break;
		const event = archive.find((item) => item.slug === slug) ?? {
			...tracks[seed % tracks.length], slug, seed: seed % 12,
			competitors: format.competitors - seed % 19,
			end: archiveDeadline(slug),
		};
		events.push(event);
	}
	return events.reverse();
}

function overallPeriods(format) {
	const { periodMonths } = format;
	const firstMonth = Math.floor(previewDate.getUTCMonth() / periodMonths) * periodMonths;
	return Array.from({ length: 6 }, (_, index) => {
		const month = firstMonth - index * periodMonths;
		const start = new Date(Date.UTC(previewDate.getUTCFullYear(), month, 1));
		const end = new Date(Date.UTC(previewDate.getUTCFullYear(), month + periodMonths, 0, 23, 59, 59));
		const year = String(start.getUTCFullYear());
		let title = year;
		let id = year;
		if (periodMonths === 1) {
			title = calendarMonth.format(start);
			id = start.toISOString().slice(0, 7);
		} else if (periodMonths === 3) {
			const quarter = start.getUTCMonth() / 3;
			title = quarterNames[quarter] + ' ' + year;
			id = year + '-q' + (quarter + 1);
		}
		const live = index === 0;
		return { id, title, start, end, events: seasonEvents(format, start, end, live), live, index };
	});
}

function getRoute() {
	const [path, query = ''] = location.hash.slice(1).split('?');
	const [, requestedType, slug] = path.split('/');
	const type = Object.hasOwn(formats, requestedType) ? requestedType : 'totd';
	const format = formats[type];
	const archive = archiveEvents(format);
	const parameters = new URLSearchParams(query);
	const periods = slug && slug !== 'archive' ? overallPeriods(format) : [];
	const origin = periods.find((item) => item.id === parameters.get('fromPeriod'));
	const archived = archive.find((event) => event.slug === slug)
		?? periods.flatMap((period) => period.events).find((event) => event.slug === slug);
	const view = slug === 'overall' || slug === 'archive' ? slug : archived ? 'detail' : 'current';
	const requestedPage = Number(parameters.get('page'));
	const page = requestedPage === 2 ? 2 : 1;
	const event = archived ?? { ...tracks[format.track], slug: format.slug, end: archiveDeadline(format.slug), competitors: format.competitors, seed: format.track };
	const period = periods.find((item) => item.id === parameters.get('period')) ?? periods[0];
	return { type, format, view, archive, event, page, period, periods, origin: view === 'detail' ? origin : undefined };
}

function routeLink(path, label, className, active = false) {
	return '<a class="' + className + '" href="#/' + path + '"' + (active ? ' aria-current="page"' : '') + '>' + label + '</a>';
}

function renderNavigation(route) {
	const { type, view, period, origin } = route;
	const section = origin ? 'overall' : view === 'detail' ? 'archive' : view;
	const selected = origin ?? (view === 'overall' ? period : undefined);
	formatNav.innerHTML = Object.entries(formats).map(([key, format]) => routeLink(
		key + (section === 'current' ? '' : '/' + section) + (key === type ? periodQuery(selected) : ''),
		format.label, 'format-link', type === key,
	)).join('');
	viewNav.innerHTML = [
		routeLink(type, 'Current event', 'view-link', view === 'current'),
		routeLink(type + '/overall' + periodQuery(selected), 'Overall standings', 'view-link', section === 'overall'),
		routeLink(type + '/archive', 'Past events', 'view-link', section === 'archive'),
	].join('');
}

function periodQuery(period) {
	return period && !period.live ? '?period=' + period.id : '';
}

function trackArt(event, className, label = '') {
	const accessibility = label ? 'role="img" aria-label="' + label + '"' : 'aria-hidden="true"';
	return '<div class="track-art ' + className + '" data-art="' + event.art + '" ' + accessibility + '><span></span></div>';
}

function heading(kicker, title, options = '') {
	return `<div class="min-w-0">
		${kicker ? `<p class="text-sm font-bold text-subtle">${kicker}</p>` : ''}
		<h1 class="mt-1 break-words font-black leading-[0.98] tracking-tight ${options || 'text-4xl sm:text-5xl'}">${title}</h1>
	</div>`;
}

function actions() {
	return `<div class="flex flex-wrap gap-2">
		<button type="button" class="primary" data-level>View level</button>
		<button type="button" class="control" data-playlist>Download playlist</button>
	</div>`;
}

function formatRemainingTime(milliseconds) {
	if (milliseconds <= 0) return 'Ended';
	for (const [unit, duration] of [['day', 86_400_000], ['hour', 3_600_000], ['minute', 60_000]]) {
		const count = Math.floor(milliseconds / duration);
		if (count > 0) return count + ' ' + unit + (count === 1 ? '' : 's');
	}
	return 'Less than 1 minute';
}

function previewNow() {
	return previewDate.getTime() + performance.now() - previewOpenedAt;
}

function remainingTime(deadline) {
	return formatRemainingTime(deadline - previewNow());
}

function recordAge(timestamp) {
	const elapsed = previewNow() - timestamp;
	return elapsed < 60_000 ? 'Just now' : formatRemainingTime(elapsed) + ' ago';
}

setInterval(() => {
	const countdown = stage.querySelector('[data-event-deadline]');
	if (countdown) countdown.textContent = remainingTime(Date.parse(countdown.dateTime));
	for (const record of stage.querySelectorAll('[data-record-age]')) {
		const age = recordAge(Date.parse(record.dateTime));
		if (record.textContent !== age) record.textContent = age;
	}
}, 1000);

function eventFacts(event, archived, empty, className) {
	const deadline = eventEndDate(event.slug);
	const timeLabel = event.end + ', 06:00 UTC';
	return `<dl class="${className}">
		<div>
			<dt class="text-xs font-bold text-subtle">${archived ? 'Ended' : 'Time remaining'}</dt>
			<dd class="mt-1 text-base font-black tabular-nums">
				${archived ? timeLabel : `<time data-event-deadline datetime="${deadline.toISOString()}">${remainingTime(deadline.getTime())}</time>`}
				${archived ? '' : `<span class="block text-xs font-medium text-subtle">Ends ${timeLabel}</span>`}
			</dd>
		</div>
		<div><dt class="text-xs font-bold text-subtle">Competitors</dt><dd class="mt-1 text-base font-black tabular-nums">${empty ? 0 : event.competitors}</dd></div>
	</dl>`;
}

function dateLabel(label, live, style) {
	return `<p class="flex flex-wrap items-center gap-2 text-sm text-subtle ${style}">
		${live ? `<span class="inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-1 text-xs font-black text-live">
			<span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>Live
		</span>` : ''}
		<span>${label}</span>
	</p>`;
}

function eventTitle(route, size) {
	const { event, view } = route;
	return `<div class="min-w-0">
		${dateLabel(eventLabel(event.slug), view !== 'detail', 'mb-2 font-bold')}
		<h1 data-level-name class="mt-1 overflow-hidden leading-[0.98] font-black tracking-tight whitespace-nowrap ${size}">${event.name}</h1>
		<p class="mt-2 text-sm text-subtle">By ${event.author}</p>
	</div>`;
}

const showcaseTitleSize = 'text-4xl sm:text-5xl xl:text-6xl';
const showcaseFactsStyle = 'grid grid-cols-2 gap-4 border-y border-line py-3';

function showcaseHeader(event, title, facts, controls, imageLabel) {
	return `<section class="overflow-hidden rounded-2xl border border-line bg-panel" data-showcase-header>
		<div class="grid lg:grid-cols-[1.75fr_1fr]">
			${trackArt(event, 'aspect-[2.05] lg:aspect-auto lg:min-h-[20rem]', imageLabel)}
			<div class="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-7 lg:p-8">
				${title}
				${facts}
				${controls}
			</div>
		</div>
	</section>`;
}

function eventHeader(route, empty) {
	const { event, view } = route;
	const archived = view === 'detail';
	return showcaseHeader(event, eventTitle(route, showcaseTitleSize), eventFacts(event, archived, empty, showcaseFactsStyle), actions(), 'Sample racing course for ' + event.name);
}

function timeLabel(milliseconds) {
	const whole = Math.floor(milliseconds / 1000);
	return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0') + '.' + String(milliseconds % 1000).padStart(3, '0');
}

function eventRows(event) {
	const reference = Math.min(previewDate.getTime(), eventEndDate(event.slug).getTime());
	const ages = event.slug === formats.totd.slug ? dailyRecordAgeMinutes : recordAgeMinutes;
	return players.map((_, index) => ({
		player: players[(index + event.seed) % players.length],
		milliseconds: 43182 + event.seed * 2038 + offsets[index],
		delta: index ? '+' + (offsets[index] / 1000).toFixed(3) : '—',
		points: points[index],
		setAt: reference - ages[index] * 60_000,
	}));
}

function podium(rows) {
	return `<section aria-labelledby="podium-heading">
		<h2 id="podium-heading" class="mb-3 text-xl font-black">Podium</h2>
		<div class="grid gap-2 sm:grid-cols-3 sm:gap-3">
			${rows.slice(0, 3).map((row, index) => `<div class="flex min-w-0 items-center gap-3 rounded-xl border bg-panel px-3.5 py-3 ${index === 0 ? 'border-brand/60' : 'border-line'}">
				<span class="grid size-9 shrink-0 place-items-center rounded-lg text-lg font-black tabular-nums ${index === 0 ? 'bg-brand text-on-brand' : 'bg-raised text-subtle'}">${index + 1}</span>
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-bold text-subtle">${row.player}</p>
					<p class="text-2xl leading-none font-black tabular-nums tracking-tight">${timeLabel(row.milliseconds)}</p>
				</div>
				<span class="text-right text-xs font-semibold tabular-nums text-subtle">${row.points.toLocaleString('en-GB')} pts</span>
			</div>`).join('')}
		</div>
	</section>`;
}

function recordSetTime(timestamp, live) {
	const iso = new Date(timestamp).toISOString();
	const date = iso.slice(0, 10).replaceAll('-', '/');
	const time = iso.slice(11, 16);
	return `<time datetime="${iso}" title="${date} ${time} UTC"${live ? ' data-record-age' : ''}>${live
		? recordAge(timestamp)
		: `<span class="whitespace-nowrap">${date}</span><br class="sm:hidden"> <span class="whitespace-nowrap">${time}</span>`}</time>`;
}

function standings(rows, options) {
	const { overall = false, live = false, caption = overall ? 'Overall standings' : 'Event leaderboard' } = options;
	const inset = `${overall ? 'px-2.5' : 'px-1'} py-3 sm:px-4`;
	const rankWidth = overall ? 'w-12' : 'w-9';
	const primaryColumn = overall ? 'Events' : 'Time';
	return `<div class="overflow-hidden rounded-xl border border-line bg-panel">
		<table class="w-full text-left text-sm tabular-nums sm:text-base">
			<caption class="sr-only">${caption}</caption>
			<thead class="border-b border-line bg-raised text-xs text-subtle sm:text-sm">
				<tr><th scope="col" class="${inset} ${rankWidth} sm:w-17">Rank</th><th scope="col" class="${inset}">Player</th>
				<th scope="col" class="${inset} text-right">${primaryColumn}</th>
				${overall ? '' : `<th scope="col" class="${inset} hidden text-right sm:table-cell">Gap</th>`}
				<th scope="col" class="${inset} text-right">Points</th>
				${overall ? '' : `<th scope="col" class="${inset} text-right">Set</th>`}</tr>
			</thead>
			<tbody class="divide-y divide-line">
				${rows.map((row, index) => `<tr class="${overall && index === 0 ? 'bg-brand/8' : ''}">
					<td class="${inset} font-black ${overall && index < 3 ? 'text-brand-text' : 'text-subtle'}">${index + 1}</td>
				<th scope="row" class="${inset} ${overall ? 'break-words' : 'wrap-anywhere text-xs sm:text-base'} font-bold">${row.player}</th>
					<td class="${inset} whitespace-nowrap text-right ${overall ? 'text-subtle' : 'font-black'}">${overall ? row.events : timeLabel(row.milliseconds)}</td>
					${overall ? '' : `<td class="${inset} hidden whitespace-nowrap text-right text-subtle sm:table-cell">${row.delta}</td>`}
					<td class="${inset} text-right font-bold">${row.points.toLocaleString('en-GB')}</td>
					${overall ? '' : `<td class="${inset} text-right text-xs text-subtle sm:text-sm">${recordSetTime(row.setAt, live)}</td>`}
				</tr>`).join('')}
			</tbody>
		</table>
	</div>`;
}

function leaderboard(rows, route) {
	const live = route.view === 'current';
	return `<section aria-labelledby="leaderboard-heading" class="min-w-0">
		<div class="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
			<h2 id="leaderboard-heading" class="text-xl font-black">${live ? 'Leaderboard' : 'Final standings'}</h2>
			${live && rows.length ? '<p class="text-sm font-bold text-subtle">Sample standings</p>' : ''}
		</div>
		${rows.length ? standings(rows, { live }) : `
			<div class="rounded-xl border border-dashed border-line bg-panel p-8 text-center">
				<p class="text-lg font-black">No times yet</p><p class="mt-1 text-sm text-subtle">Set a time during this event to appear on the leaderboard.</p>
			</div>`}
	</section>`;
}

const ghostPresets = [[1, '#1'], [3, 'Top 3'], [10, 'Top 10'], [20, 'Top 20'], [0, 'All Ghosts']];
const sampleGhostCount = 24;

function ghostExplorer(hasGhosts) {
	return `<section aria-labelledby="ghost-explorer-heading" class="space-y-3">
		<div>
			<h2 id="ghost-explorer-heading" class="text-xl font-black">Ghost Explorer</h2>
			<p class="mt-1 text-sm text-subtle">Replay tournament PBs and compare racing lines.</p>
		</div>
		${hasGhosts ? `<details data-ghost-explorer class="overflow-hidden rounded-xl border border-line bg-panel">
			<summary class="p-4 font-bold">Load ${sampleGhostCount} sample ghosts</summary>
			<div class="space-y-4 border-t border-line p-4">
				<fieldset class="flex flex-wrap gap-2">
					<legend class="mb-2 text-sm font-bold text-subtle">Ghosts to replay</legend>
					${ghostPresets.map(([count, label], index) => `<label class="control cursor-pointer"><input type="radio" name="ghost-preset" value="${count}"${index === 0 ? ' checked' : ''}>${label}</label>`).join('')}
				</fieldset>
				<label data-ghost-pb class="flex items-center gap-2 text-sm font-bold" hidden><input type="checkbox">Compare my PB</label>
				<p data-ghost-pb-hint class="text-sm text-subtle"></p>
				<div class="overflow-hidden rounded-lg border border-line">
					<canvas aria-hidden="true" class="block h-auto w-full bg-neutral-950" width="760" height="230"></canvas>
					<div class="flex flex-wrap items-center gap-3 p-3">
						<button type="button" data-ghost-play class="control">Play</button>
						<label class="flex min-w-32 flex-1 items-center gap-2 text-sm">Replay timeline
							<input type="range" value="0" min="0" step="1" class="min-w-0 flex-1" data-ghost-seek>
						</label>
						<span data-ghost-clock class="text-sm tabular-nums">0:00.000</span>
					</div>
				</div>
				<p data-ghost-selection class="text-sm text-subtle" aria-live="polite"></p>
			</div>
		</details>` : '<p class="rounded-xl border border-dashed border-line bg-panel p-4 text-sm text-subtle">No tournament ghosts yet.</p>'}
	</section>`;
}

function initGhostExplorer(explorer, event) {
	const ranked = eventRows(event);
	const pb = explorer.querySelector('[data-ghost-pb] input');
	const pbHint = explorer.querySelector('[data-ghost-pb-hint]');
	const seek = explorer.querySelector('[data-ghost-seek]');
	const play = explorer.querySelector('[data-ghost-play]');
	const clock = explorer.querySelector('[data-ghost-clock]');
	const selection = explorer.querySelector('[data-ghost-selection]');
	const canvas = explorer.querySelector('canvas');
	const context = canvas.getContext('2d');
	const path = [[48, 176], [175, 115], [308, 160], [445, 58], [586, 130], [711, 53]];
	const colors = ['#facc15', '#a78bfa', '#f472b6', '#4ade80', '#fb923c', '#22d3ee'];
	const leader = ranked[0];
	const personalBest = leader.milliseconds + 1650;
	const ghostTimes = Array.from({ length: sampleGhostCount }, (_, index) => ranked[index]?.milliseconds ?? ranked.at(-1).milliseconds + (index - ranked.length + 1) * 85);
	let activeTimes = [];
	let elapsed = 0;
	let frame = 0;
	let previousFrame = 0;

	function draw() {
		const position = Math.round(elapsed);
		const displayTime = timeLabel(position);
		seek.value = String(position);
		seek.setAttribute('aria-valuetext', displayTime);
		clock.textContent = displayTime;
		if (!context) return;
		context.clearRect(0, 0, canvas.width, canvas.height);
		context.beginPath();
		for (const [x, y] of path) context.lineTo(x, y);
		context.lineWidth = 14;
		context.lineJoin = 'round';
		context.lineCap = 'round';
		context.strokeStyle = '#57534e';
		context.stroke();
		activeTimes.forEach(({ duration, color }, index) => {
			const position = Math.min(elapsed / duration, 1) * (path.length - 1);
			const segment = Math.min(Math.floor(position), path.length - 2);
			const fraction = position - segment;
			const [startX, startY] = path[segment];
			const [endX, endY] = path[segment + 1];
			context.beginPath();
			context.arc(startX + (endX - startX) * fraction, startY + (endY - startY) * fraction + (index % 5 - 2) * 3, index === 0 ? 8 : 6, 0, 2 * Math.PI);
			context.fillStyle = color;
			context.fill();
		});
	}

	function pause() {
		cancelAnimationFrame(frame);
		frame = 0;
		play.textContent = 'Play';
	}

	function tick() {
		if (!explorer.isConnected || !explorer.open) return pause();
		const now = performance.now();
		elapsed = Math.min(Number(seek.max), elapsed + now - previousFrame);
		previousFrame = now;
		draw();
		if (elapsed >= Number(seek.max)) return pause();
		frame = requestAnimationFrame(tick);
	}

	function selectGhosts() {
		const hasTime = hasPreviewTournamentTime();
		pb.closest('label').hidden = !hasTime;
		pbHint.hidden = hasTime;
		pbHint.textContent = previewSignedIn.checked ? 'Set a tournament time to compare your PB ghost.' : 'Sign in to compare your PB ghost.';
		const preset = Number(explorer.querySelector('[name="ghost-preset"]:checked').value);
		const selected = ghostTimes.slice(0, preset || ghostTimes.length);
		activeTimes = selected.map((duration, index) => ({ duration, color: colors[index % colors.length] }));
		const compare = hasTime && pb.checked;
		if (compare) activeTimes.push({ duration: personalBest, color: '#38bdf8' });
		seek.max = String(Math.max(...activeTimes.map(({ duration }) => duration)));
		elapsed = Math.min(elapsed, Number(seek.max));
		selection.textContent = (selected.length === 1 ? '1 sample ghost' : `${selected.length} sample ghosts`)
			+ ` · #1 ${leader.player} ${timeLabel(leader.milliseconds)}`
			+ (compare ? ` · Your PB ${timeLabel(personalBest)} (+${((personalBest - leader.milliseconds) / 1000).toFixed(3)} s)` : '');
		draw();
	}

	play.addEventListener('click', () => {
		if (frame) return pause();
		if (elapsed >= Number(seek.max)) elapsed = 0;
		previousFrame = performance.now();
		play.textContent = 'Pause';
		frame = requestAnimationFrame(tick);
	});
	seek.addEventListener('input', () => {
		elapsed = Number(seek.value);
		draw();
	});
	explorer.addEventListener('change', selectGhosts);
	selectGhosts();
	return selectGhosts;
}

function joinDetails() {
	return `<details data-join-guide class="rounded-xl border border-line bg-panel px-4 py-3">
		<summary class="font-bold">How to join</summary>
		<ol class="mt-3 list-decimal space-y-1 ps-5 text-sm text-subtle">
			<li><a class="font-bold text-brand-text underline" href="https://zeepki.st/wiki/setup-modkist">Install Modkist and GTR</a>.</li>
			<li>Join an online room playing the event track or host one with the playlist.</li>
			<li>Set your fastest time before the deadline. No signup needed.</li>
		</ol>
	</details>`;
}

function renderEvent(route) {
	const active = route.view === 'current';
	const empty = active && scenario.value === 'empty';
	if (active && scenario.value === 'waiting') {
		return `<section class="rounded-2xl border border-line bg-panel p-6 sm:p-10">
			${heading('', 'Waiting for the next event')}
			<p class="mb-5 mt-3 text-subtle">Next event starts ${route.format.opens} at 06:00 UTC.</p>
			${routeLink(route.type + '/archive', 'Browse past events', 'primary')}
		</section>`;
	}
	const rows = empty ? [] : eventRows(route.event);
	const backPath = route.origin ? '/overall' + periodQuery(route.origin) : '/archive';
	const backLabel = route.origin ? '‹ Overall standings' : '‹ Past events';
	const back = active ? '' : '<p class="mb-3">' + routeLink(route.type + backPath, backLabel, 'text-sm font-bold text-brand-text hover:underline') + '</p>';
	const help = active ? joinDetails() : '';
	const board = leaderboard(rows, route);
	const ghosts = ghostExplorer(rows.length > 0);
	const header = eventHeader(route, empty);
	return `${back}<div class="space-y-5 sm:space-y-6">${header}${rows.length ? podium(rows) : ''}${board}${help}${ghosts}</div>`;
}

function seasonPicker({ period, periods }) {
	return `<div class="inline-flex flex-wrap items-center gap-2 text-sm font-bold text-subtle">
		<label for="overall-period">Season</label>
		<select id="overall-period" class="control text-ink">
			${periods.map((item) => `<option value="${item.id}"${item.id === period.id ? ' selected' : ''}>${item.title}</option>`).join('')}
		</select>
	</div>`;
}

function renderOverall(route) {
	const { format, period } = route;
	const completed = period.events.length;
	const rows = [9842, 9732, 9626, 9412, 9036, 8765, 8149, 7904].map((total, index) => ({
		player: players[(index + format.track + period.index + 2) % players.length],
		events: Math.max(0, completed - (index % 4)),
		points: Math.round(total * completed / 30),
	}));
	const range = calendarDate.formatRange(period.start, period.end);
	const title = `${heading('', period.title, showcaseTitleSize)}
		${dateLabel(range, period.live, 'mt-2')}`;
	const labelStyle = 'text-xs font-bold text-subtle';
	const valueStyle = 'mt-1 text-base font-black tabular-nums';
	const stats = `<dl class="${showcaseFactsStyle}">
		<div><dt class="${labelStyle}">Events scored</dt><dd class="${valueStyle}">${completed} completed events</dd></div>
		${period.live ? `<div><dt class="${labelStyle}">Updated</dt><dd class="${valueStyle}"><time datetime="${previewDate.toISOString()}">16 Dec 2026, 06:10 UTC</time></dd></div>` : ''}
	</dl>`;
	const board = standings(rows, { overall: true, caption: period.title + ' overall standings' });
	const header = showcaseHeader(period.events[0] ?? route.event, `<div class="min-w-0">${title}</div>`, stats, `<div>${seasonPicker(route)}</div>`);
	const included = `<section aria-labelledby="season-levels">
		<h2 id="season-levels" class="mb-3 text-xl font-black">Tournament levels</h2>
		<ul class="${eventCardGridStyle}">
			${period.events.map((event) => eventCard(route, event, period.id)).join('')}
		</ul>
	</section>`;
	return `<div class="space-y-5">${header}${board}${included}</div>`;
}

const eventCardGridStyle = 'grid grid-cols-1 gap-3 sm:grid-cols-3';

function eventCard(route, event, fromPeriod) {
	const meta = eventLabel(event.slug);
	const path = route.type + '/' + event.slug + (fromPeriod ? '?fromPeriod=' + fromPeriod : '');
	const titleTag = fromPeriod ? 'h3' : 'h2';
	return `<li><a class="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-panel hover:border-brand/60" href="#/${path}">
		${trackArt(event, 'aspect-[2.15]')}
		<div class="min-w-0 flex-1 p-4">
			<p class="text-xs font-bold text-subtle">${meta}</p>
			<${titleTag} data-level-name class="mt-0.5 overflow-hidden text-lg leading-tight font-black whitespace-nowrap group-hover:text-brand-text">${event.name}</${titleTag}>
			<p class="mt-0.5 text-sm text-subtle">By ${event.author}</p>
		</div>
		<dl class="flex justify-between gap-3 border-t border-line px-4 py-3 text-sm">
			<div class="min-w-0"><dt class="text-xs text-subtle">Winner</dt><dd class="break-words font-bold">${eventRows(event)[0].player}</dd></div>
			<div class="shrink-0 text-right"><dt class="text-xs text-subtle">Entries</dt><dd class="font-bold tabular-nums">${event.competitors.toLocaleString('en-GB')}</dd></div>
		</dl>
	</a></li>`;
}

function renderArchive(route) {
	const pageSize = 3;
	const { archive, page, format, type } = route;
	const items = archive.slice((page - 1) * pageSize, page * pageSize);
	const path = type + '/archive';
	return `<section class="space-y-5">
		<header>
			${heading('Track of the ' + format.label, 'Past events')}
		</header>
		<ul class="${eventCardGridStyle}">
			${items.map((event) => eventCard(route, event)).join('')}
		</ul>
		<nav aria-label="Archive pagination" class="flex flex-wrap items-center justify-center gap-3 text-sm">
			${page > 1 ? routeLink(path, 'Previous', 'control') : '<button class="control" disabled>Previous</button>'}
			<span class="text-subtle">Page ${page} of 2</span>
			${page < 2 ? routeLink(path + '?page=2', 'Next', 'control') : '<button class="control" disabled>Next</button>'}
		</nav>
	</section>`;
}

function render() {
	const route = getRoute();
	const formatTitle = 'Track of the ' + route.format.label;
	tournamentTitle.textContent = formatTitle;
	renderNavigation(route);
	const path = '/' + route.type + (route.view === 'current' ? '' : '/' + (route.view === 'detail' ? route.event.slug : route.view));
	stage.dataset.route = path;
	document.title = (route.view === 'archive' ? 'Past events' : route.view === 'overall' ? route.period.title + ' · Overall standings' : route.event.name) + ' · ' + formatTitle + ' · ZeepCentraal';
	if (route.view === 'archive') return renderArchive(route);
	if (route.view === 'overall') return renderOverall(route);
	return renderEvent(route);
}

function setTheme(light) {
	document.documentElement.className = light ? 'light' : 'dark';
	theme.textContent = light ? 'Dark mode' : 'Light mode';
	theme.setAttribute('aria-pressed', String(light));
}

setTheme(new URLSearchParams(location.search).get('theme') === 'light');
theme.addEventListener('click', () => {
	const light = !document.documentElement.classList.contains('light');
	setTheme(light);
	const url = new URL(location);
	if (light) url.searchParams.set('theme', 'light');
	else url.searchParams.delete('theme');
	history.replaceState(null, '', url);
});
scenario.addEventListener('change', () => {
	const { type, view } = getRoute();
	if (view !== 'current') location.hash = '/' + type;
	else renderRoute();
	stage.focus({ preventScroll: true });
	stage.scrollIntoView({ block: 'start' });
});
let focusSeasonPicker = false;
stage.addEventListener('change', (event) => {
	if (event.target.id !== 'overall-period') return;
	const { type, periods } = getRoute();
	const selected = periods.find((period) => period.id === event.target.value);
	const hash = '#/' + type + '/overall' + periodQuery(selected);
	if (location.hash === hash) return;
	focusSeasonPicker = true;
	location.hash = hash;
});
stage.addEventListener('click', (event) => {
	const button = event.target.closest('button');
	if (!button) return;
	const { event: track } = getRoute();
	if (button.hasAttribute('data-level')) {
		document.getElementById('level-preview').innerHTML = trackArt(track, 'aspect-[2.3]', 'Sample racing course for ' + track.name)
			+ '<div class="p-5">' + heading('Sample level', track.name, 'text-3xl') + '<p class="mt-2 text-sm text-subtle">By ' + track.author + '</p></div>';
		dialog.setAttribute('aria-label', track.name + ' level preview');
		dialog.showModal();
	}
	if (button.hasAttribute('data-playlist')) {
		const sample = { name: track.name, author: track.author, event: track.slug, preview: true };
		const url = URL.createObjectURL(new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' }));
		const download = document.createElement('a');
		download.href = url;
		download.download = track.slug + '-playlist-preview.json';
		download.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}
});

let updateGhostComparison;

function hasPreviewTournamentTime() {
	return previewSignedIn.checked && previewHasTime.checked;
}

function updatePlayerPreview() {
	previewHasTime.closest('label').hidden = !previewSignedIn.checked;
	const guide = stage.querySelector('[data-join-guide]');
	if (guide) guide.hidden = hasPreviewTournamentTime() && scenario.value !== 'empty';
	updateGhostComparison?.();
}

previewSignedIn.addEventListener('change', updatePlayerPreview);
previewHasTime.addEventListener('change', updatePlayerPreview);

function renderRoute() {
	updateGhostComparison = undefined;
	stage.innerHTML = render();
	fitLevelNames();
	updatePlayerPreview();
	const explorer = stage.querySelector('[data-ghost-explorer]');
	explorer?.addEventListener('toggle', () => {
		if (!explorer.isConnected) return;
		if (explorer.open) updateGhostComparison ??= initGhostExplorer(explorer, getRoute().event);
		explorer.querySelector('summary').textContent = explorer.open ? 'Hide ghost explorer' : 'Show ghost explorer';
	});
}

function fitLevelNames() {
	const names = [...stage.querySelectorAll('[data-level-name]')];
	for (const name of names) name.style.fontSize = '';
	const sizes = names.map((name) => {
		const { clientWidth, scrollWidth } = name;
		if (clientWidth === 0 || scrollWidth <= clientWidth) return '';
		return Math.floor(parseFloat(getComputedStyle(name).fontSize) * clientWidth / scrollWidth) + 'px';
	});
	names.forEach((name, index) => { name.style.fontSize = sizes[index]; });
}

window.addEventListener('resize', fitLevelNames);
document.fonts.addEventListener('loadingdone', fitLevelNames);
window.addEventListener('hashchange', () => {
	if (location.hash === '#stage') return;
	renderRoute();
	const target = focusSeasonPicker ? document.getElementById('overall-period') ?? stage : stage;
	focusSeasonPicker = false;
	target.focus({ preventScroll: true });
	window.scrollTo(0, 0);
});

document.querySelector('a[href="#stage"]').addEventListener('click', (event) => {
	event.preventDefault();
	stage.focus();
	stage.scrollIntoView({ block: 'start' });
});

renderRoute();
