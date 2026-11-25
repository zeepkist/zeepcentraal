import { describe, expect, test, vi } from 'vitest'
import { PointerCaptureHandler } from '../../app/utils/pointerCaptureHandler'

class TestHandler extends PointerCaptureHandler {
	enter = vi.fn()
	exit = vi.fn()
	position = vi.fn()

	constructor(el: Element, zero: Element, dx = 0, dy = 0) {
		super(el, zero, dx, dy)
	}

	protected enterCapture() {
		this.enter()
	}

	protected exitCapture() {
		this.exit()
	}

	protected applyPosition(x: number, y: number) {
		this.position(x, y)
	}
}

function fixture(renderedWidth = 200, renderedHeight = 100) {
	const root = {
		getAttribute: (name: string) => ({ width: '400', height: '200' })[name],
		getBoundingClientRect: () => ({ width: renderedWidth, height: renderedHeight }),
		closest: () => root,
	}
	const target = Object.assign(new EventTarget(), {
		closest: () => root,
		getBoundingClientRect: () => ({ left: 110, top: 60 }),
		setPointerCapture: vi.fn(),
	})
	const zero = {
		closest: () => root,
		getBoundingClientRect: () => ({ left: 100, top: 50 }),
	}
	return {
		root,
		target,
		el: target as unknown as Element,
		zero: zero as unknown as Element,
	}
}

function pointer(target: EventTarget, type: string, values: Partial<PointerEvent> = {}) {
	target.dispatchEvent(
		Object.assign(new Event(type), {
			clientX: 0,
			clientY: 0,
			pointerId: 7,
			pointerType: 'mouse',
			button: 0,
			...values,
		}),
	)
}

describe('pointer capture handler', () => {
	test('captures the pointer and scales positions relative to the reference and grab offset', () => {
		const { target, el, zero } = fixture()
		const handler = new TestHandler(el, zero, 10, 6)
		pointer(target, 'pointermove', { clientX: 140, clientY: 80 })
		expect(handler.position).not.toHaveBeenCalled()

		pointer(target, 'pointerdown', { clientX: 118, clientY: 65 })
		expect(target.setPointerCapture).toHaveBeenCalledWith(7)
		expect(handler.enter).toHaveBeenCalledOnce()

		pointer(target, 'pointermove', { clientX: 140, clientY: 80 })
		expect(handler.position).toHaveBeenLastCalledWith(74, 56)

		pointer(target, 'lostpointercapture')
		expect(handler.exit).toHaveBeenCalledOnce()
		pointer(target, 'pointermove', { clientX: 150, clientY: 90 })
		expect(handler.position).toHaveBeenCalledOnce()
	})

	test('supports independent horizontal and vertical CSS scaling', () => {
		const { target, el, zero } = fixture(100, 100)
		const handler = new TestHandler(el, zero, 8, 6)
		pointer(target, 'pointerdown', { clientX: 112, clientY: 63 })
		pointer(target, 'pointermove', { clientX: 130, clientY: 70 })
		expect(handler.position).toHaveBeenCalledWith(120, 40)
	})

	test('ignores secondary mouse buttons but accepts touch', () => {
		const { target, el, zero } = fixture()
		const handler = new TestHandler(el, zero)
		pointer(target, 'pointerdown', { button: 2 })
		pointer(target, 'pointermove', { clientX: 10 })
		expect(handler.enter).not.toHaveBeenCalled()
		expect(handler.position).not.toHaveBeenCalled()
		pointer(target, 'pointerdown', { pointerType: 'touch', button: -1 })
		expect(handler.enter).toHaveBeenCalledOnce()
	})

	test('rejects elements without an SVG or its dimensions', () => {
		const { target, el, zero, root } = fixture()
		const addEventListener = vi.spyOn(target, 'addEventListener')
		target.closest = () => null as unknown as typeof root
		expect(() => new TestHandler(el, zero)).toThrow('cannot find parent svg element')
		target.closest = () => root
		root.getAttribute = () => undefined
		expect(() => new TestHandler(el, zero)).toThrow('cannot find parent svg element')
		expect(addEventListener).not.toHaveBeenCalled()
	})

	test('accepts the SVG root itself as the reference', () => {
		const { el, root } = fixture()
		expect(() => new TestHandler(el, root as unknown as Element)).not.toThrow()
	})

	test.each(['another SVG', 'a detached element', 'a nested SVG'])(
		'rejects a reference in %s without registering listeners',
		(reference) => {
			const { target, el, root } = fixture()
			const addEventListener = vi.spyOn(target, 'addEventListener')
			const otherRoot = { ...root }
			const zero = {
				closest: () => (reference === 'a detached element' ? null : otherRoot),
			}
			expect(() => new TestHandler(el, zero as unknown as Element)).toThrow(
				'reference element must belong to the same svg',
			)
			expect(addEventListener).not.toHaveBeenCalled()
		},
	)
})
