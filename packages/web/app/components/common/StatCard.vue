<template>
	<component
		:is="wrapper"
		:to="to"
		:class="
			to
				? 'group block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
				: undefined
		"
	>
		<UCard
			:ui="
				showcase
					? {
							root: 'rounded-2xl border border-border bg-card ring-0 shadow-none',
							body: 'p-4 sm:p-4',
						}
					: { root: 'rounded-lg border-border bg-card/80' }
			"
			:class="
				to
					? 'transition motion-hover motion-feedback group-hover:border-primary/50 group-hover:shadow-lg group-hover:shadow-primary/5 motion-safe:group-hover:-translate-y-1'
					: undefined
			"
		>
			<div class="flex items-start justify-between gap-4">
				<div class="min-w-0 flex-1">
					<p class="text-sm text-muted-foreground">
						{{ label }}
					</p>
					<p
						:aria-label="valueLabel"
						class="tabular mt-2"
						:class="
							showcase
								? 'text-2xl font-black tracking-tight text-highlighted wrap-anywhere'
								: 'text-3xl font-bold'
						"
					>
						<slot name="value">{{ value }}</slot>
					</p>
				</div>
				<div class="rounded-md bg-primary/10 p-2 text-primary">
					<TablerIcon :name="icon" />
				</div>
			</div>
			<slot name="details">
				<dl
					v-if="details?.length"
					class="mt-4 grid gap-2 border-t border-border/70 pt-3"
					:class="details.length === 4 ? 'grid-cols-4' : 'grid-cols-2'"
				>
					<div v-for="detail in details" :key="detail.label" class="min-w-0">
						<dt :title="detail.label" class="truncate text-xs text-muted-foreground">
							{{ detail.label }}
						</dt>
						<dd :title="detail.value" class="tabular mt-1 truncate font-semibold">
							{{ detail.value }}
						</dd>
					</div>
				</dl>
			</slot>
		</UCard>
	</component>
</template>

<script setup lang="ts">
import { NuxtLink } from '#components'
import type { TablerIconName } from '~/utils/icons'

const props = defineProps<{
	label: string
	value?: string
	valueLabel?: string
	icon: TablerIconName
	details?: Array<{ label: string; value: string }>
	showcase?: boolean
	to?: string
}>()

const wrapper = computed(() => (props.to ? NuxtLink : 'div'))
</script>
