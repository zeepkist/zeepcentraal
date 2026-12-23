<script setup lang="ts">
import type { SubmissionContest } from '~/utils/superLeagueSubmission'
import { submissionRuleLimits } from '~/utils/superLeagueSubmission'

const { locale } = useAppI18n()
const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
const props = defineProps<{ contest: SubmissionContest }>()
const limits = computed(() => submissionRuleLimits(props.contest.rules))
const modes = computed(() =>
	Array.isArray(props.contest.rules.requiredModes)
		? props.contest.rules.requiredModes.join(', ')
		: '',
)
const checkpoints = computed(() =>
	Array.isArray(props.contest.rules.fixedCheckpoints) ? props.contest.rules.fixedCheckpoints : [],
)
</script>

<template>
	<UCard :ui="{ root: 'border-primary/15', body: 'space-y-5' }">
		<template #header>
			<div class="flex items-center gap-3">
				<TablerIcon name="notes" class="size-5 text-primary" />
				<h2 class="text-lg font-semibold text-highlighted">Contest rules</h2>
			</div>
		</template>
		<p class="text-sm text-muted-foreground">
			Follow the theme requirements for {{ contest.name }}, along with these rules. The Steam
			announcement has the full theme details.
		</p>
		<section class="space-y-2">
			<h3 class="text-xs font-black uppercase tracking-wide text-primary">Entry</h3>
			<dl class="space-y-3 text-sm">
				<div>
					<dt class="font-bold text-highlighted">One submission per player</dt>
					<dd class="text-muted-foreground">
						Replace or update your Workshop level or submission until the deadline.
					</dd>
				</div>
				<div>
					<dt class="font-bold text-highlighted">Up to 3 builders</dt>
					<dd class="text-muted-foreground">
						A collaboration counts as the submission for every listed builder.
					</dd>
				</div>
				<div>
					<dt class="font-bold text-highlighted">Build during this contest</dt>
					<dd class="text-muted-foreground">
						Build and publish your level within the contest period.
					</dd>
				</div>
			</dl>
		</section>
		<section class="space-y-2 border-t border-border pt-4">
			<h3 class="text-xs font-black uppercase tracking-wide text-primary">
				Track Requirements
			</h3>
			<dl class="space-y-3 text-sm">
				<div>
					<dt class="font-bold text-highlighted">
						{{ limits.minTime }}–{{ limits.maxTime }} seconds to finish
					</dt>
					<dd class="text-muted-foreground">
						Set the author time along the intended route at a reasonable pace. Automatic
						validation checks the saved author time. Levels outside this range are
						disqualified.
					</dd>
				</div>
				<div>
					<dt class="font-bold text-highlighted">
						At least {{ limits.minCheckpoints }} checkpoints
					</dt>
					<dd class="text-muted-foreground">
						Add checkpoints where needed to make the intended route clear or prevent
						shortcuts.
					</dd>
				</div>
				<div>
					<dt class="font-bold text-highlighted">Clear, consistent route</dt>
					<dd class="text-muted-foreground">
						Keep routes and linked checkpoints visible. Avoid misleading finishes, risky
						finishes, and elements that make progression unclear. Challenge and troll
						levels are ineligible.
					</dd>
				</div>
				<div>
					<dt class="font-bold text-highlighted">
						{{ numberFormat.format(limits.maxBlocks) }} blocks maximum
					</dt>
				</div>
			</dl>
		</section>
		<section class="space-y-2 border-t border-border pt-4">
			<h3 class="text-xs font-black uppercase tracking-wide text-primary">Logic Blocks</h3>
			<dl class="space-y-3 text-sm">
				<div>
					<dt class="font-bold text-highlighted">Logic 2.0 is allowed</dt>
					<dd class="text-muted-foreground">
						Use moving blocks, gates, triggers, and timers.
						<NuxtLink
							to="https://steamcommunity.com/ogg/1440670/announcements/detail/705528385946782729?snr=2___"
							target="_blank"
							rel="noopener noreferrer"
							class="font-semibold text-primary underline underline-offset-4"
							>Logic 2.0 announcement</NuxtLink
						>
					</dd>
				</div>
				<div class="rounded-lg border border-error/20 bg-error/5 p-3">
					<dt class="font-bold text-highlighted">No random blocks</dt>
					<dd class="text-muted-foreground">
						Blocks marked with cheese or dice disqualify the level. Levels must behave
						consistently between attempts.
					</dd>
				</div>
			</dl>
		</section>
		<dl
			v-if="modes || contest.rules.maxCenterSpan || checkpoints.length"
			class="space-y-3 rounded-lg bg-elevated p-4 text-sm"
		>
			<div v-if="modes">
				<dt class="font-medium">Required modes</dt>
				<dd class="mt-1 text-muted-foreground">{{ modes }}</dd>
			</div>
			<div v-if="contest.rules.maxCenterSpan">
				<dt class="font-medium">Maximum center span</dt>
				<dd class="mt-1 text-muted-foreground">{{ contest.rules.maxCenterSpan }}</dd>
			</div>
			<div v-if="checkpoints.length">
				<dt class="font-medium">Required checkpoint positions</dt>
				<dd class="mt-1 break-words text-muted-foreground">{{ checkpoints }}</dd>
			</div>
		</dl>
	</UCard>
</template>
