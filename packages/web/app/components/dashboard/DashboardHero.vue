<template>
	<ShowcaseCard>
		<div
			class="grid lg:grid-cols-[minmax(0,1.75fr)_minmax(22rem,1fr)]"
			:role="pending ? 'status' : undefined"
			:aria-label="pending ? t('common.loading') : undefined"
		>
			<div class="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-7 lg:p-8">
				<template v-if="pending">
					<USkeleton class="h-12 w-3/4" />
					<USkeleton class="h-5 w-full" />
					<div class="grid grid-cols-2 gap-4 sm:grid-cols-3">
						<USkeleton v-for="index in 6" :key="index" class="h-11 w-full" />
					</div>
				</template>
				<template v-else>
					<ShowcaseTitle :title="title" />
					<p class="max-w-2xl leading-relaxed text-muted-foreground">{{ description }}</p>
					<dl
						v-if="metrics?.length"
						class="grid grid-cols-2 gap-4 border-y border-border py-3 sm:grid-cols-3"
					>
						<ShowcaseFact
							v-for="metric in metrics"
							:key="metric.label"
							:label="metric.label"
						>
							<span
								class="flex items-center gap-2 wrap-anywhere"
								:class="{ 'text-muted-foreground': metric.muted }"
							>
								<TablerIcon
									:name="metric.icon"
									class="size-4 shrink-0 text-primary"
								/>
								{{ metric.value }}
							</span>
						</ShowcaseFact>
					</dl>
					<ul v-if="panel?.features?.length" class="grid gap-2 text-sm">
						<li v-for="feature in panel.features" :key="feature" class="flex gap-2">
							<TablerIcon
								name="circle-check"
								class="mt-0.5 size-4 shrink-0 text-primary"
							/>
							<span>{{ feature }}</span>
						</li>
					</ul>
					<LoginPrompt
						v-if="loginPrompt"
						:title="loginPrompt.label"
						:steam-label="loginPrompt.steamLabel"
						:discord-label="loginPrompt.discordLabel"
						:or-label="loginPrompt.orLabel"
						compact
						@login="$emit('login', $event)"
					/>
				</template>
			</div>
			<div
				class="flex min-w-0 flex-col justify-center gap-5 border-t border-border bg-muted/30 p-5 sm:p-7 lg:border-l lg:border-t-0 lg:p-8"
			>
				<template v-if="pending">
					<USkeleton class="h-7 w-2/3" />
					<USkeleton v-for="index in 2" :key="index" class="h-16 w-full" />
				</template>
				<template v-else-if="panel">
					<div>
						<h2
							class="flex items-center gap-2 text-xl font-black tracking-tight text-highlighted"
						>
							{{ panel.title }}
						</h2>
						<p class="mt-2 text-sm leading-relaxed text-muted-foreground">
							{{ panel.description }}
						</p>
					</div>
					<div class="grid gap-2">
						<DashboardHeroAction
							v-for="action in actions"
							:key="action.href"
							:action="action"
						/>
					</div>
				</template>
			</div>
		</div>
	</ShowcaseCard>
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
