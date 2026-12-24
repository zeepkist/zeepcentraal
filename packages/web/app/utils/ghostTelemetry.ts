import type { GhostPlaybackFrame, LoadedPlaybackGhost } from '../types/ghost'

export function telemetryScale(
	series: readonly (readonly GhostPlaybackFrame[])[],
	zoomed: boolean,
) {
	let peak = 0,
		minimum = Infinity
	for (const frames of series)
		for (const { speed } of frames) {
			if (speed === undefined || !Number.isFinite(speed)) continue
			peak = Math.max(peak, speed)
			minimum = Math.min(minimum, speed)
		}
	const step = zoomed ? 5 : 10
	const floor = zoomed && Number.isFinite(minimum) ? Math.floor(minimum / step) * step : 0
	return { floor, limit: Math.max(floor + 10, Math.ceil(peak / step) * step) }
}

export function telemetryY(speed: number, limit: number, floor: number) {
	return Math.round(((limit - speed) / (limit - floor)) * 3800) / 100 + 2
}

export function telemetryWindow(time: number, duration: number, zoomed: boolean) {
	const width = zoomed ? Math.min(5, duration) : duration
	const start = Math.max(0, Math.min(duration - width, time - width / 2))
	return { start, end: start + width }
}

export function telemetrySamples(
	frames: readonly GhostPlaybackFrame[],
	start: number,
	end: number,
) {
	if (!frames.length || (frames.at(-1)?.time ?? 0) < start || (frames[0]?.time ?? 0) > end)
		return []
	if (start === 0 && (frames.at(-1)?.time ?? 0) <= end) return frames
	// Include one sample either side for continuous lines and held inputs.
	let lowIndex = 0,
		highIndex = frames.length
	while (lowIndex < highIndex) {
		const middle = (lowIndex + highIndex) >>> 1
		if ((frames[middle]?.time ?? 0) < start) lowIndex = middle + 1
		else highIndex = middle
	}
	const from = Math.max(0, lowIndex - 1)
	let until = lowIndex
	while (until < frames.length && (frames[until]?.time ?? 0) < end) until++
	return frames.slice(from, until + 1)
}

// Keep extrema in each column so brief speed losses survive downsampling.
// Never join across missing samples.
export function telemetryPaths(
	samples: readonly GhostPlaybackFrame[],
	end: number,
	limit: number,
	start = 0,
	floor = 0,
) {
	const x = (time: number) => Math.round(((time - start) / (end - start)) * 100000) / 100
	const y = (speed: number) => telemetryY(speed, limit, floor)
	let speed = '',
		column = -1,
		connected = false
	let low = 0,
		high = 0,
		first = 0,
		last = 0
	function flush() {
		if (column < 0) return
		const points = [first, low, high, last].sort((a, b) => a - b)
		let previous = -1
		for (const index of points) {
			if (index === previous) continue
			const frame = samples[index]
			if (!frame || frame.speed === undefined) continue
			speed += (connected ? 'L' : 'M') + x(frame.time) + ' ' + y(frame.speed)
			previous = index
			connected = true
		}
		column = -1
	}
	for (const [index, frame] of samples.entries()) {
		const value = frame.speed
		if (value === undefined || !Number.isFinite(value)) {
			flush()
			connected = false
			continue
		}
		const next = Math.max(0, Math.floor(x(frame.time)))
		if (column !== next) {
			flush()
			column = next
			first = low = high = index
		}
		if (value < (samples[low]?.speed ?? value)) low = index
		if (value > (samples[high]?.speed ?? value)) high = index
		last = index
	}
	flush()
	function band(key: 'armsUp' | 'braking', row: number) {
		let path = '',
			available = false,
			start: number | undefined
		for (const frame of samples) {
			if (typeof frame[key] === 'boolean') available = true
			if (frame[key] === true) start ??= frame.time
			else if (start !== undefined) {
				path += 'M' + x(start) + ' ' + row + 'H' + x(frame.time)
				start = undefined
			}
		}
		if (start !== undefined)
			path +=
				'M' + x(start) + ' ' + row + 'H' + x(Math.min(end, samples.at(-1)?.time ?? start))
		return available ? path : null
	}
	return { speed, armsUp: band('armsUp', 49), braking: band('braking', 61) }
}

export function telemetryTime(seconds: number) {
	const ms = Math.round(seconds * 1000)
	return Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(3).padStart(6, '0')
}

export function telemetryReading(
	frame: GhostPlaybackFrame | null,
	time: number,
	run: LoadedPlaybackGhost,
) {
	const frames = run.ghost.frames
	if (
		!frame ||
		time > run.record.time ||
		time < (frames[0]?.time ?? 0) ||
		time > (frames.at(-1)?.time ?? 0)
	)
		return null
	return {
		speed: frame.speed !== undefined && Number.isFinite(frame.speed) ? frame.speed : null,
		armsUp: frame.armsUp,
		braking: frame.braking,
	}
}

export type TelemetryLabelBox = { x: number; top: number; height: number }

// Reserve space for the focused driver first. Keep the car visible between
// the upper and lower label stacks. Dense groups can still use the chart rows.
export function placeTelemetryLabel(
	placed: TelemetryLabelBox[],
	x: number,
	preferredTop: number,
	carY: number,
	height: number,
	viewportHeight: number,
) {
	// Test exact edges of occupied labels. Fixed jumps can skip a free slot
	// when drivers project to slightly different heights.
	function overlap(top: number) {
		return placed.find(
			(box) =>
				Math.abs(box.x - x) < 224 &&
				top < box.top + box.height + 6 &&
				top > box.top - height - 6,
		)
	}
	let top = Math.min(preferredTop, carY - height - 16)
	for (let box = overlap(top); box; box = overlap(top)) top = box.top - height - 6
	if (top < 4) {
		top = carY + 24
		for (let box = overlap(top); box; box = overlap(top)) top = box.top + box.height + 6
	}
	if (top + height > viewportHeight - 4) return null
	placed.push({ x, top, height })
	return top
}
