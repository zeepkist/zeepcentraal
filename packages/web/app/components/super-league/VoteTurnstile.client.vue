<script setup lang="ts">
import { isLocalTurnstileHost, loadTurnstile } from '~/utils/turnstile.client'

const emit = defineEmits<{ token: [token: string | null] }>()
const config = useRuntimeConfig()
const local = isLocalTurnstileHost()
const widget = useTemplateRef<HTMLDivElement>('widget')
const error = shallowRef(false)
let widgetId: string | undefined
let disposed = false

onMounted(async () => {
	if (local) return
	try {
		const turnstile = await loadTurnstile()
		if (disposed || !widget.value) return
		widgetId = turnstile.render(widget.value, {
			sitekey: String(config.public.turnstileSiteKey),
			action: 'zsl-vote',
			appearance: 'always',
			theme: 'auto',
			size: 'flexible',
			callback: (token: string) => emit('token', token),
			'error-callback': () => {
				error.value = true
				emit('token', null)
			},
			'expired-callback': () => emit('token', null),
		})
	} catch {
		if (!disposed) error.value = true
	}
})

onScopeDispose(() => {
	disposed = true
	if (widgetId && window.turnstile) window.turnstile.remove(widgetId)
})
</script>

<template>
	<p v-if="local" class="text-sm text-muted-foreground">
		Voting requires verification on the hosted site.
	</p>
	<div v-else ref="widget" class="cf-turnstile min-h-16 max-w-96" />
	<p v-if="error" role="alert" class="text-sm text-error">
		Verification unavailable. Reload page.
	</p>
</template>
