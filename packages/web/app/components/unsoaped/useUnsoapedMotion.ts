import { onBeforeUnmount, onMounted, type Ref, shallowRef } from 'vue'

const key = 'unsoaped-reduced-motion'
const easing = 'cubic-bezier(0.23, 1, 0.32, 1)'
const numbers = new Intl.NumberFormat('en-GB')

export function useUnsoapedMotion(root: Ref<HTMLElement | null>) {
	const reduced = shallowRef(true)
	const ready = shallowRef(false)
	let system: MediaQueryList
	let preference: boolean | undefined
	let stop: (() => void) | undefined

	function sync() {
		stop?.()
		reduced.value = preference ?? system.matches
		const story = root.value
		if (!story) return
		const animate = !reduced.value && !!window.IntersectionObserver

		const scenes = Array.from(
			story.querySelectorAll<HTMLElement>('main > section'),
			(section) => ({
				section,
				copy: section.querySelector<HTMLElement>('.chapter-copy'),
				heading: section.querySelector<HTMLElement>('h2'),
			}),
		)
		let current: HTMLElement | undefined
		const [base, overlay] = Array.from(story.querySelectorAll<HTMLElement>('.scene-layer'))
		if (!base || !overlay) return
		const targets = story.querySelectorAll<HTMLElement>('[data-enter]')
		const counts = new Map<HTMLElement, number>()
		let entering: IntersectionObserver
		let outside: IntersectionObserver
		let fade: Animation | undefined
		let frame = 0

		const paint = () => {
			frame = 0
			// Measure the stationary copy wrapper. The heading itself moves during entry.
			const line = innerHeight * 0.75
			let nextTop = Infinity
			const scene = scenes.findLast(({ copy }) => {
				if (!copy) return true
				const top = copy.getBoundingClientRect().top
				if (top <= line) return true
				nextTop = top
				return false
			})
			if (!scene) return
			const { section, heading } = scene
			const opacity = animate ? Math.min(1, (nextTop - line) / (innerHeight * 0.1)) : 1
			section.style.opacity = opacity < 1 ? String(opacity) : ''
			if (current === section) return
			if (current) {
				delete current.dataset.current
				current.style.opacity = ''
			}
			current = section
			section.dataset.current = 'true'
			if (animate && heading) reveal(heading)
			const theme = section.dataset.theme
			if (!theme) return
			const texture = section.dataset.texture ?? ''
			const previous = overlay.dataset.theme
			if (animate) story.dataset.active = theme
			story.dataset.backdrop = theme
			story.style.setProperty(
				'--active-ink',
				getComputedStyle(section).getPropertyValue('--card-ink'),
			)
			if (previous === theme && overlay.dataset.texture === texture) return
			fade?.cancel()
			base.dataset.theme = previous ?? theme
			base.dataset.texture = overlay.dataset.texture ?? texture
			overlay.dataset.theme = theme
			overlay.dataset.texture = texture
			if (animate && previous)
				fade = overlay.animate({ opacity: [0, 1] }, { duration: 300, easing })
		}
		function schedule() {
			if (!frame) frame = requestAnimationFrame(paint)
		}
		function reset(target: HTMLElement) {
			delete target.dataset.shown
			const id = counts.get(target)
			if (id !== undefined) cancelAnimationFrame(id)
			counts.delete(target)
		}
		function reveal(target: HTMLElement) {
			if (target.dataset.shown) return
			target.dataset.shown = 'true'
			const counter = target.querySelector<HTMLElement>(':scope > dd > .lead-counter')
			if (!counter) return
			const start = performance.now() + Number(target.dataset.delay ?? 0)
			const tick = (now: number) => {
				const t = Math.min(1, Math.max(0, (now - start) / 600))
				counter.textContent = numbers.format(
					Math.round(Number(counter.dataset.value) * (1 - (1 - t) ** 4)),
				)
				if (t < 1) counts.set(target, requestAnimationFrame(tick))
				else counts.delete(target)
			}
			tick(start)
		}
		function observe() {
			entering?.disconnect()
			outside?.disconnect()
			// IntersectionObserver resolves percentage margins against viewport width.
			entering = new IntersectionObserver(
				(entries) => {
					for (const entry of entries)
						if (
							entry.isIntersecting &&
							(!entry.target.matches('.chapter-copy h2') ||
								current?.contains(entry.target))
						)
							reveal(entry.target as HTMLElement)
				},
				{ rootMargin: `-${Math.round(innerHeight / 4)}px 0px` },
			)
			outside = new IntersectionObserver((entries) => {
				for (const entry of entries)
					if (!entry.isIntersecting) reset(entry.target as HTMLElement)
			})
			for (const target of targets) {
				entering.observe(target)
				outside.observe(target)
			}
			schedule()
		}
		paint()
		if (animate) observe()
		window.addEventListener('scroll', schedule, { passive: true })
		window.addEventListener('resize', animate ? observe : schedule)
		const resize = new ResizeObserver(schedule)
		resize.observe(story)
		stop = () => {
			entering?.disconnect()
			outside?.disconnect()
			resize.disconnect()
			window.removeEventListener('scroll', schedule)
			window.removeEventListener('resize', animate ? observe : schedule)
			cancelAnimationFrame(frame)
			fade?.cancel()
			targets.forEach(reset)
			if (current) {
				delete current.dataset.current
				current.style.opacity = ''
			}
			delete story.dataset.backdrop
			delete story.dataset.active
		}
	}
	function toggle() {
		preference = !reduced.value
		try {
			localStorage.setItem(key, String(preference))
		} catch {
			/* Private storage unavailable. */
		}
		sync()
	}
	onMounted(() => {
		system = matchMedia('(prefers-reduced-motion: reduce)')
		try {
			const stored = localStorage.getItem(key)
			if (stored !== null) preference = stored === 'true'
		} catch {
			/* Follow system preference. */
		}
		system.addEventListener('change', sync)
		sync()
		ready.value = true
	})
	onBeforeUnmount(() => {
		system?.removeEventListener('change', sync)
		stop?.()
	})
	return { ready, reduced, toggle }
}
