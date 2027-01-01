import { fileURLToPath } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
	plugins: [vue()],
	resolve: {
		dedupe: ['vue', 'pinia'],
		alias: {
			'~': fileURLToPath(new URL('./app', import.meta.url)),
		},
	},
	test: {
		silent: 'passed-only',
		reporters: ['minimal'],
		deps: {
			interopDefault: false,
		},
		environment: 'node',
		include: ['tests/unit/**/*.spec.ts'],
		fsModuleCache: true,
	},
})
