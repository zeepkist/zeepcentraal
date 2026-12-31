<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core'
import { computed, shallowRef } from 'vue'

import { signSprites } from './signSprites'

const props = defineProps<{ sheet: string; codes?: string }>()

const entries = computed(() => {
	if (props.codes) {
		return props.codes.split(' ').map((text) => ({
			text,
			index: signSprites.findIndex(
				(sprite) => sprite.sheet === props.sheet && sprite.emoji === text,
			),
		}))
	}
	return signSprites.flatMap(({ sheet, name }, index) =>
		sheet === props.sheet ? [{ text: `<sprite="${sheet}" name="${name}">`, index }] : [],
	)
})

function position(index: number) {
	return { '--x': `${-(index % 10) * 2}rem`, '--y': `${-Math.floor(index / 10) * 2}rem` }
}

const { t } = useAppI18n()
const toast = useToast()
const copied = shallowRef<string>()
const failed = shallowRef(false)
const feedbackDurationMs = 1000
const { start: startResetTimer, stop: stopResetTimer } = useTimeoutFn(
	() => {
		copied.value = undefined
	},
	feedbackDurationMs,
	{ immediate: false },
)

function gridText() {
	const sprites = entries.value.map((entry) => entry.text)
	const rows: string[] = []
	for (let offset = 0; offset < sprites.length; offset += 4) {
		rows.push(
			sprites
				.slice(offset, offset + 4)
				.map((sprite, column) => `<pos=${column * 4}em>${sprite}`)
				.join(''),
		)
	}

	return `<align=left><line-height=200%>${rows.join('\n')}</line-height></align>`
}

async function copy(text?: string) {
	stopResetTimer()
	try {
		await navigator.clipboard.writeText(text ?? gridText())
	} catch {
		copied.value = undefined
		failed.value = true
		return
	}
	failed.value = false
	copied.value = text ?? 'grid'
	startResetTimer()
	toast.add({
		duration: feedbackDurationMs,
		title: t('wikiContent.spriteGrid.clipboard'),
		color: 'success',
		icon: 'i-tabler-check',
	})
}
</script>

<template>
	<fieldset class="my-6 min-w-0">
		<legend class="sr-only">{{ codes ? sheet + ' emoji' : sheet }}</legend>
		<pre
			class="overflow-x-auto"
		><code><template v-for="({ text, index }, row) in entries" :key="text"><button
			type="button"
			class="inline-flex cursor-pointer items-center gap-2 rounded px-1 text-left align-middle hover:bg-muted hover:text-primary focus-visible:text-primary focus-visible:outline-primary active:text-primary"
			:class="{ 'text-primary': copied === text }"
			:aria-label="t('wikiContent.spriteGrid.copyItem', { text })"
			@click="copy(text)"
		><span :class="{ preview: index >= 0 }" :style="position(index)">{{ text }}</span><UIcon :name="copied === text ? 'i-tabler-check' : 'i-tabler-copy'" class="size-4 shrink-0" aria-hidden="true" /></button>{{ row + 1 === entries.length ? '' : '\n' }}</template></code></pre>
		<div class="not-prose flex flex-wrap items-center gap-3">
			<UButton
				v-if="!codes"
				type="button"
				color="neutral"
				variant="soft"
				:label="
					copied === 'grid'
						? t('wikiContent.spriteGrid.copied')
						: t('wikiContent.spriteGrid.copy')
				"
				:aria-label="t('wikiContent.spriteGrid.copyLabel', { sheet })"
				:icon="copied === 'grid' ? 'i-tabler-check' : 'i-tabler-copy'"
				@click="copy()"
			/>
			<span role="status" :class="failed ? 'text-sm text-error' : 'sr-only'">
				{{
					failed
						? t('wikiContent.spriteGrid.failed')
						: copied === 'grid'
							? t('wikiContent.spriteGrid.copied')
							: ''
				}}
			</span>
		</div>
	</fieldset>
</template>

<style scoped>
.preview::before {
	content: '';
	display: inline-block;
	width: 2rem;
	height: 2rem;
	margin: 0.125rem 0.75rem 0.125rem 0;
	vertical-align: middle;
	background: url('/assets/wiki/sign-sprites.avif') no-repeat var(--x) var(--y) / 20rem;
}
</style>
