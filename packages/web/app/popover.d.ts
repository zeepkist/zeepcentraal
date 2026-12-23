import 'vue'

declare module 'vue' {
	interface HTMLAttributes {
		popover?: boolean | 'auto' | 'manual' | 'hint'
	}
	interface ButtonHTMLAttributes {
		popovertarget?: string
	}
}
