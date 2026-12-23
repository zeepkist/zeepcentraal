<script setup lang="ts">
const { t } = useAppI18n()

defineProps<{
	title: string
	description?: string
	steamLabel?: string
	discordLabel?: string
	orLabel?: string
	compact?: boolean
}>()

const emit = defineEmits<{
	login: [provider: 'steam' | 'discord']
}>()
</script>

<template>
	<section
		:class="
			compact
				? 'border-t border-border pt-4'
				: 'rounded-2xl border border-primary/25 bg-linear-to-br from-primary/15 via-card to-card p-6 shadow-sm sm:p-8'
		"
	>
		<div :class="compact ? 'flex items-center gap-2' : 'flex items-start gap-4'">
			<span
				:class="
					compact
						? 'text-primary'
						: 'grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary'
				"
			>
				<TablerIcon name="login" :class="compact ? 'size-5' : 'size-6'" />
			</span>
			<div>
				<h2 :class="compact ? 'font-semibold' : 'text-xl font-bold text-highlighted'">
					{{ title }}
				</h2>
				<p v-if="description" class="mt-1 text-sm text-muted-foreground">
					{{ description }}
				</p>
			</div>
		</div>
		<div
			:class="
				compact
					? 'mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-x-4'
					: 'mt-4 flex flex-wrap items-start gap-3'
			"
		>
			<UButton
				color="primary"
				variant="solid"
				:block="compact"
				size="lg"
				@click="emit('login', 'steam')"
			>
				<TablerIcon name="brand-steam" class="size-4" />
				{{ steamLabel ?? t('auth.steam') }}
			</UButton>
			<span class="text-sm text-muted-foreground" :class="{ 'mt-2': !compact }">{{
				orLabel ?? t('auth.loginPrompt.or')
			}}</span>
			<div :class="compact ? 'contents' : 'max-w-sm space-y-2'">
				<UButton
					color="primary"
					variant="outline"
					:block="compact"
					size="lg"
					@click="emit('login', 'discord')"
				>
					<TablerIcon name="brand-discord" class="size-4" />
					{{ discordLabel ?? t('auth.discord') }}
				</UButton>
				<p
					class="text-xs leading-relaxed text-muted-foreground"
					:class="{ 'col-span-full': compact }"
				>
					{{ t('auth.loginPrompt.discordRequirement') }}
				</p>
			</div>
		</div>
	</section>
</template>
