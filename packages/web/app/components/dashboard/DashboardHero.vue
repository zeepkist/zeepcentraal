<template>
	<UCard
		class="relative overflow-hidden rounded-3xl border-primary/25 bg-linear-to-br from-primary/20 via-card to-card"
	>
		<div
			class="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.72fr)] lg:items-stretch"
			:role="pending ? 'status' : undefined"
			:aria-label="pending ? t('common.loading') : undefined"
		>
			<div v-if="pending" class="flex min-w-0 flex-col justify-center" aria-hidden="true">
				<USkeleton class="h-9 w-3/4 md:h-12" />
				<USkeleton class="mt-4 h-7 w-4/5" />
				<div class="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
					<div v-for="index in 3" :key="index" class="rounded-xl border border-border/60 bg-background/45 p-3">
						<USkeleton class="h-4 w-20 max-w-full" />
						<USkeleton class="mt-2 h-7 w-16" />
					</div>
				</div>
			</div>
			<div v-else class="relative flex min-w-0 flex-col justify-center">
				<h1 class="max-w-3xl text-3xl font-black tracking-tight text-balance md:text-5xl">
					{{ title }}
				</h1>
				<p class="mt-4 max-w-2xl text-lg text-muted-foreground">{{ description }}</p>
				<div v-if="metrics?.length" class="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
					<div
						v-for="metric in metrics"
						:key="metric.label"
						class="rounded-xl border border-border/60 bg-background/45 p-3 backdrop-blur-sm"
						:class="{ 'opacity-65': metric.muted }"
					>
						<div
							class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
						>
							<TablerIcon :name="metric.icon" class="size-4 text-primary" />
							{{ metric.label }}
						</div>
						<p class="mt-2 text-xl font-black tabular-nums">{{ metric.value }}</p>
					</div>
				</div>
				<div v-if="loginPrompt" class="mt-7">
					<LoginPrompt
						:title="loginPrompt.label"
						:steam-label="loginPrompt.steamLabel"
						:discord-label="loginPrompt.discordLabel"
						:or-label="loginPrompt.orLabel"
						compact
						@login="$emit('login', $event)"
					/>
				</div>
			</div>
			<div v-if="pending" class="rounded-2xl border border-primary/20 bg-background/50 p-5" aria-hidden="true">
				<div class="flex items-start gap-3">
					<USkeleton class="size-11 shrink-0 rounded-xl" />
					<div class="flex-1"><USkeleton class="h-7 w-40 max-w-full" /><USkeleton class="mt-1 h-5 w-full" /></div>
				</div>
				<div class="mt-5 grid gap-2">
					<USkeleton v-for="index in 2" :key="index" class="h-14 w-full rounded-xl" />
				</div>
			</div>
			<div
				v-else-if="panel"
				class="rounded-2xl border border-primary/20 bg-background/50 p-5 shadow-xl shadow-black/5 backdrop-blur-md"
			>
				<div class="flex items-start gap-3">
					<span class="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
						<TablerIcon :name="panel.icon" class="size-6" />
					</span>
					<div>
						<h2 class="text-xl font-black">{{ panel.title }}</h2>
						<p class="mt-1 text-sm leading-relaxed text-muted-foreground">{{ panel.description }}</p>
					</div>
				</div>
				<ul v-if="panel.features?.length" class="mt-4 grid gap-2 text-sm">
					<li v-for="feature in panel.features" :key="feature" class="flex gap-2">
						<TablerIcon name="circle-check" class="mt-0.5 size-4 shrink-0 text-primary" />
						<span>{{ feature }}</span>
					</li>
				</ul>
				<div class="mt-5 grid gap-2">
					<DashboardHeroAction v-for="action in actions" :key="action.href" :action="action" />
				</div>
			</div>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import LoginPrompt from '~/components/auth/LoginPrompt.vue'
import type { HeroAction, HeroMetric, HeroPanel } from '~/types/app'

const { t } = useAppI18n()

defineProps<{
	title: string
	description: string
	actions: HeroAction[]
	metrics?: HeroMetric[]
	panel?: HeroPanel
	pending?: boolean
	loginPrompt?: {
		label: string
		steamLabel: string
		discordLabel: string
		orLabel: string
	}
}>()

defineEmits<{
	login: [provider: 'steam' | 'discord']
}>()
</script>
