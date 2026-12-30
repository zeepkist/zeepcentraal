<script setup lang="ts">
const { t } = useAppI18n()
useSeoMeta({ title: () => t('auth.privacyManagement'), robots: 'noindex, nofollow' })

type Player = {
	id: number
	steamId: string
	name: string | null
	suppressed: boolean
	linked: boolean
	ghosts: number
	pending: number
	failed: number
}

const actions = {
	erase: 'Erase optional data',
	suppress: 'Suppress name',
	release: 'Lift suppression',
}
type Action = keyof typeof actions
const steamId = ref('')
const verifiedDiscordId = ref('')
const player = ref<Player>()
const confirmAction = ref<Action>()
const busy = ref(false)
const error = ref('')
const message = ref('')

async function submit(action: Action | 'lookup') {
	if (busy.value) return

	const id = steamId.value.trim()

	if (action !== 'lookup' && (player.value?.steamId !== id || confirmAction.value !== action))
		return

	busy.value = true
	error.value = ''
	message.value = ''
	confirmAction.value = undefined

	try {
		const response = await $fetch<Player | { error: string }>('/api/admin/privacy', {
			method: 'POST',
			body: {
				action,
				steamId: id,
				verifiedDiscordId:
					action === 'erase' && !player.value?.linked
						? verifiedDiscordId.value.trim() || undefined
						: undefined,
			},
		})

		if ('error' in response) {
			error.value = response.error
			player.value = undefined
		} else {
			player.value = response
			if (action !== 'lookup')
				message.value = 'Profile updated. Check ghost processing below.'
		}
	} catch {
		error.value = 'Could not confirm the request. Look up the player again before retrying.'
		player.value = undefined
	} finally {
		busy.value = false
		verifiedDiscordId.value = ''
	}
}

watch(steamId, () => {
	player.value = undefined
	confirmAction.value = undefined
	verifiedDiscordId.value = ''
	message.value = ''
	error.value = ''
})
</script>

<template>
	<ShowcasePage>
		<PageHeader title-only :title="t('auth.privacyManagement')" />
		<ShowcaseCard class="space-y-5 p-5 sm:p-7">
			<form class="flex items-end gap-3" @submit.prevent="submit('lookup')">
				<UFormField label="Steam ID">
					<UInput
						v-model="steamId"
						:disabled="busy"
						required
						pattern="[0-9]{17}"
						autocomplete="off"
					/>
				</UFormField>
				<UButton type="submit" :loading="busy">{{
					player ? 'Refresh status' : 'Find player'
				}}</UButton>
			</form>
			<UAlert v-if="error" color="error" :title="error" />
			<UAlert v-if="message" color="success" :title="message" />
			<template v-if="player">
				<div>
					<h2 class="text-xl font-semibold">{{ player.name || 'Unknown player' }}</h2>
					<p class="flex flex-wrap gap-x-4">
						<span>Player #{{ player.id }}</span>
						<span>Steam ID {{ player.steamId }}</span>
					</p>
					<p class="flex flex-wrap gap-x-4">
						<span>{{ player.linked ? 'Discord linked' : 'Discord unlinked' }}</span>
						<span>
							{{ player.suppressed ? 'Name suppressed' : 'Name restoration allowed' }}
						</span>
					</p>
				</div>
				<p class="flex flex-wrap gap-x-4">
					<span>{{ player.ghosts }} stored ghosts</span>
					<span>{{ player.pending }} pending</span>
					<span>{{ player.failed }} failed</span>
				</p>
				<UAlert
					v-if="player.failed"
					color="warning"
					title="Redaction incomplete. Failed files may still expose names."
				/>
				<div class="flex flex-wrap gap-3">
					<UButton color="error" :disabled="busy" @click="confirmAction = 'erase'">{{
						actions.erase
					}}</UButton>
					<UButton
						color="neutral"
						:disabled="busy"
						@click="confirmAction = player.suppressed ? 'release' : 'suppress'"
					>
						{{ player.suppressed ? actions.release : actions.suppress }}
					</UButton>
				</div>
				<div v-if="confirmAction" class="space-y-3 border-t pt-4">
					<h3 class="font-semibold">
						{{ actions[confirmAction] }} for Steam ID {{ player.steamId }}?
					</h3>
					<template v-if="confirmAction === 'erase'">
						<p>
							Permanently clears the name, linked Discord ID, notification
							preferences, watches and donor attribution. Ends current auth sessions.
							Persisted name suppression is unaffected.
						</p>
						<UFormField
							v-if="!player.linked"
							label="Previously linked Discord ID"
							hint="Optional"
						>
							<UInput v-model="verifiedDiscordId" autocomplete="off" />
						</UFormField>
					</template>
					<p v-if="confirmAction === 'release'">
						Future activity can restore the current name on all results.
					</p>
					<p v-else>
						Existing ghost names will be permanently redacted where possible. Steam IDs
						and competitive results stay public.
					</p>
					<p v-if="confirmAction === 'suppress'">
						Automatic updates cannot restore this name until an administrator lifts
						suppression.
					</p>
					<div class="flex gap-3">
						<UButton color="error" @click="submit(confirmAction)"
							>Confirm {{ actions[confirmAction].toLowerCase() }}</UButton
						>
						<UButton
							color="neutral"
							variant="outline"
							@click="confirmAction = undefined"
							>Cancel</UButton
						>
					</div>
				</div>
			</template>
		</ShowcaseCard>
	</ShowcasePage>
</template>
