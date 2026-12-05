<script setup lang="ts">
import { isLocalTurnstileHost, loadTurnstile } from '~/utils/turnstile.client'

const emit = defineEmits<{ verified: [] }>()
const { t } = useAppI18n()
const config = useRuntimeConfig()
const local = isLocalTurnstileHost()
const widget = useTemplateRef<HTMLDivElement>('widget')
const status = shallowRef<'loading' | 'ready' | 'verifying' | 'error'>('loading')
let widgetId: string | undefined
let disposed = false

onMounted(async () => {
	if (local) {
		emit('verified')
		return
	}
	try {
		const turnstile = await loadTurnstile()
		if (disposed || !widget.value) return
		widgetId = turnstile.render(widget.value, {
			sitekey: String(config.public.turnstileSiteKey),
			action: 'record-replay',
			appearance: 'always',
			theme: 'auto',
			size: 'flexible',
			callback: verify,
			'error-callback': () => {
				status.value = 'error'
			},
			'expired-callback': () => {
				status.value = 'ready'
			},
		})
		status.value = 'ready'
	} catch {
		status.value = 'error'
	}
})

onScopeDispose(() => {
	disposed = true
	if (widgetId && window.turnstile) window.turnstile.remove(widgetId)
})

async function verify(token: string) {
	if (status.value === 'verifying') return
	status.value = 'verifying'
	try {
		const result = await $fetch<{ success: boolean }>(
			new URL('/turnstile/verify', String(config.public.backendUrl)).toString(),
			{
				method: 'POST',
				body: { token },
				credentials: 'omit',
			},
		)
		if (!result.success) throw new Error('Turnstile verification failed')
		emit('verified')
	} catch {
		status.value = 'error'
		if (widgetId && window.turnstile) window.turnstile.reset(widgetId)
	}
}

</script>

<template>
	<section
		v-if="!local"
		class="rounded-2xl border border-border bg-card/60 px-6 py-8 text-center"
		aria-labelledby="turnstile-heading"
	>
		<TablerIcon name="shield-check" class="mx-auto size-10 text-primary" />
		<h2 id="turnstile-heading" class="mt-3 text-lg font-semibold">
			{{ t('pages.recordDetail.turnstile.title') }}
		</h2>
		<p class="mx-auto mt-1 max-w-xl text-sm text-muted-foreground">
			{{ t('pages.recordDetail.turnstile.description') }}
		</p>
		<div
			ref="widget"
			class="cf-turnstile mx-auto mt-5 min-h-16 max-w-96"
			:data-sitekey="String(config.public.turnstileSiteKey)"
		/>
		<p v-if="status === 'verifying'" class="mt-3 text-sm text-muted-foreground" role="status">
			{{ t('pages.recordDetail.turnstile.verifying') }}
		</p>
		<p v-else-if="status === 'error'" class="mt-3 text-sm text-error" role="alert">
			{{ t('pages.recordDetail.turnstile.error') }}
		</p>
	</section>
</template>
