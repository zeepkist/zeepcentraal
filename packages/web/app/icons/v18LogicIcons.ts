import { createVueComponent } from '@tabler/icons-vue'

export const IconLogicPort = createVueComponent('outline', 'logic-port', 'LogicPort', [
	['path', { d: 'M9 2h6v13h-6z' }],
	['path', { d: 'M6 15h12v7H6z', fill: 'currentColor' }],
])
export const IconLogicTrigger = createVueComponent('outline', 'logic-trigger', 'LogicTrigger', [
	[
		'path',
		{
			d: 'M12 8a4 4 0 1 1-4 4M12 5a7 7 0 1 1-7 7M7 5h1l2.5 2.5v2l1.5 1.5a1 1 0 1 1-1 1l-1.5-1.5h-2l-2.5-2.5v-1h2v-2z',
		},
	],
])
export const IconLogicGenerator = createVueComponent(
	'outline',
	'logic-generator',
	'LogicGenerator',
	[
		['circle', { cx: '12', cy: '12', r: '8', opacity: '.8' }],
		[
			'path',
			{
				d: 'M2.5 12h3m13 0h3M12 2.5v3m0 13v3M5.282 5.282l2.121 2.121m9.192 9.192l2.121 2.121M5.282 18.718l2.121-2.121m9.192-9.192l2.121-2.121',
			},
		],
	],
)
export const IconLogicTicker = createVueComponent('outline', 'logic-ticker', 'LogicTicker', [
	['circle', { cx: '12', cy: '12', r: '10' }],
	['path', { d: 'M12 12l4-6.928M20 12h.001M12 20v.001M4 12h-.001M12 4v-.001' }],
])
export const IconLogicDateTime = createVueComponent('outline', 'logic-date-time', 'LogicDateTime', [
	['circle', { cx: '12', cy: '14', r: '6' }],
	[
		'path',
		{
			d: 'M2 5a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v16a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-16M16 1v4M8 1v4M2 9h6m8 0h6M12 14l1.041-5.91M12 14h6',
		},
	],
])
export const IconLogicPlayerInput = createVueComponent(
	'outline',
	'logic-player-input',
	'LogicPlayerInput',
	[
		[
			'path',
			{
				d: 'M6 16h12a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2M11 16v-8a3 3 1 1 1 2 0v8',
			},
		],
	],
)
