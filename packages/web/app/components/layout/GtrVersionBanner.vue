<script setup lang="ts">
import { useQuery } from '@urql/vue'
import { useWindowScroll } from '@vueuse/core'
import { Zc_GtrUpdateDocument } from '@zeepkist/graphql/generated'

import { gtrUpdate } from '~/utils/gtrUpdate'

const { t } = useAppI18n()
const { y } = useWindowScroll()
const compact = computed(() => y.value > 0)
const session = useSessionStore()
const userId = computed(() => session.user?.id)
const result = useQuery({
	query: Zc_GtrUpdateDocument,
	variables: computed(() => ({ userId: userId.value ?? 0 })),
	pause: computed(() => import.meta.server || !userId.value),
	requestPolicy: 'network-only',
})
const notice = computed(() => {
	if (!userId.value || result.operation.value?.variables.userId !== userId.value) return null
	const data = result.data.value
	return gtrUpdate(data?.records?.nodes[0]?.modVersion, data?.versions?.nodes[0])
})
const infoId = computed(() =>
	notice.value?.severity === 'info'
		? `gtr-update-${userId.value}-${notice.value.latest}`
		: undefined,
)
</script>

<template>
	<UBanner
		v-if="notice"
		:key="infoId ?? 'error'"
		:id="infoId"
		:role="notice.severity === 'info' ? 'status' : 'alert'"
		:color="notice.severity"
		:icon="notice.severity === 'info' ? 'i-tabler-info-circle' : 'i-tabler-alert-triangle'"
		:close="notice.severity === 'info'"
		:ui="{
			root: 'z-40',
			container: [
				'h-auto motion-safe:transition-[padding]',
				notice.severity === 'info' || compact ? 'py-1' : 'py-6',
			],
			center: 'flex-1 justify-center',
			left: 'lg:flex-none',
			right: 'lg:flex-none',
			title: [
				'whitespace-normal text-center motion-safe:transition-[font-size,line-height]',
				notice.severity === 'error' && !compact && 'text-xl font-bold sm:text-2xl',
			],
		}"
	>
		<template #title>
			{{
				notice.severity === 'error'
					? t('gtrUpdate.error', notice)
					: t('gtrUpdate.info', notice)
			}}
			<ULink
				to="/wiki/setup-modkist"
				class="font-bold text-inherit underline underline-offset-2 hover:text-inherit"
			>
				{{ t('gtrUpdate.setup') }}
			</ULink>
		</template>
	</UBanner>
</template>
