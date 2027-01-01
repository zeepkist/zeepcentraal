import { createApp, h } from 'vue'

import { createNuxtApp } from '#app/nuxt'

import '../../app/assets/css/tailwind.css'
import ContentInfoCard from '../../app/components/content/ContentInfoCard.vue'
import ContentInfoGrid from '../../app/components/content/ContentInfoGrid.vue'

const app = createApp({
	render: () =>
		h('main', { class: 'p-4' }, [
			h('div', { 'data-testid': 'fixture' }, [
				h(ContentInfoGrid, { 'data-testid': 'normal-grid' }, () => [
					h(ContentInfoCard, {
						title: 'First card',
						description: 'First description',
						icon: 'clock',
					}),
					h(ContentInfoCard, {
						title: 'Second card',
						description: 'Second description',
						variant: 'vertical',
					}),
					h(ContentInfoCard, { title: 'Third card', description: 'Third description' }),
				]),
				h(ContentInfoGrid, { 'data-testid': 'small-grid', variant: 'small' }, () => [
					h(ContentInfoCard, {
						title: 'Small first',
						description: 'Small first description',
					}),
					h(ContentInfoCard, {
						title: 'Small second',
						description: 'Small second description',
					}),
					h(ContentInfoCard, {
						title: 'Small third',
						description: 'Small third description',
					}),
				]),
			]),
		]),
})

createNuxtApp({ vueApp: app })
app.mount('#fixture')
