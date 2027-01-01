import { createVueComponent, type IconNode } from '@tabler/icons-vue'
import { h } from 'vue'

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
export const IconLogicDisplay = createVueComponent('outline', 'logic-display', 'LogicDisplay', [
	[
		'path',
		{
			d: 'M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -10M11.5 8h1a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z',
		},
	],
])
export const IconLogicPassthrough = createVueComponent(
	'outline',
	'logic-passthrough',
	'LogicPassthrough',
	[['path', { d: 'M12 6v12M6 10l8-3M18 14l-8 3' }]],
)
export const IconLogicMath3 = createVueComponent('outline', 'logic-math-3', 'LogicMath3', [
	['path', { d: 'M4 18h16l-3 3m3-3l-3-3M6 20v-16l-3 3m3-3l3 3M10 14l10-10' }],
])
export const IconLogicLogic = createVueComponent('outline', 'logic-logic', 'LogicLogic', [
	[
		'path',
		{
			d: 'M5.5 7.5a2 2 0 0 1 2 -2h9a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-9a2 2 0 0 1 -2 -2v-9M2 9h3.5M2 15h3.5M18.5 12h3.5M12 16v.01M12 13a2 2 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483',
		},
	],
])
export const IconSignalManipulation = createVueComponent(
	'outline',
	'signal-manipulation',
	'SignalManipulation',
	[['path', { d: 'M2 2h4v8h4M4 14v6h6l-2 2m0-4l2 2M14 22h4v-8h4' }]],
)
export const IconLogicTransistor = createVueComponent(
	'outline',
	'logic-transistor',
	'LogicTransistor',
	[['path', { d: 'M3 12h5m3 0h1m3 0h1m3 0h1M18 2v4m-6 0l6 12v4' }]],
)
export const IconLogicMultiplexer = createVueComponent(
	'outline',
	'logic-multiplexer',
	'LogicMultiplexer',
	[['path', { d: 'M17 12l-10-8v16zM17 12h4M12 3v5M3 14h4M3 18h4M3 10h4M3 6h4' }]],
)
export const IconLogicDemultiplexer = createVueComponent(
	'outline',
	'logic-demultiplexer',
	'LogicDemultiplexer',
	[['path', { d: 'M7 12l10-8v16zM3 12h4M12 3v5M17 14h4M17 18h4M17 10h4M17 6h4' }]],
)
export const IconLogicPulse = createVueComponent('outline', 'logic-pulse', 'LogicPulse', [
	['path', { d: 'M3 20h7v-16h4v16h7' }],
])
export const IconMemory45 = createVueComponent('outline', 'memory45', 'Memory45', [
	[
		'path',
		{
			d: 'M12 11v2M16 11v2M3 7h18a1 1 0 0 1 1 1v1a1 1 0 0 1 -1 1a1 1 0 0 0 -1 1v1a1 1 0 0 0 1 1a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-18a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1a1 1 0 0 0 1 -1v-1a1 1 0 0 0 -1 -1a1 1 0 0 1 -1 -1v-1a1 1 0 0 1 1 -1M8 11v2M4 17v2M7 17v2M10 17v2M20 17v2M17 17v2M13 17v2',
			transform: 'translate(12 -5) rotate(45)',
		},
	],
])
export const IconLogicResetTicker = createVueComponent(
	'outline',
	'logic-reset-ticker',
	'LogicResetTicker',
	[
		[
			'path',
			{
				d: 'M12 22a10 10 0 1 1 10-10M12 12l4-6.928M20 12h.001M12 20v.001M4 12h-.001M12 4v-.001M15 22v-7h4v3.5h-4l4 3.5',
			},
		],
	],
)
export const IconLogicCounter = createVueComponent('outline', 'logic-counter', 'LogicCounter', [
	[
		'path',
		{
			d: 'M5 10v4a2 2 0 1 0 4 0v-4a2 2 0 1 0 -4 0M14 7h6M17 4v6M14 18h6',
		},
	],
])
export const IconLogicTimer = createVueComponent('outline', 'logic-timer', 'LogicTimer', [
	[
		'path',
		{
			d: 'M12 2a10 10 0 0 1 5 1.34M12 12l4-6.928M20 12h.001M12 20v.001M4 12h-.001M12 4v-.001',
		},
	],
	[
		'path',
		{
			d: 'M12 2a10 10 0 1 0 5 1.34',
			'stroke-dashoffset': '2',
			'stroke-dasharray': '2 4',
		},
	],
])
export const IconLogicForce = createVueComponent('outline', 'logic-force', 'LogicForce', [
	[
		'path',
		{
			d: 'M12 4a8 8 0 0 0 0 16a8 8 0 0 0 0-16zM12 8l-2 4h3l-2 4',
		},
	],
])
export const IconLogicCannon = createVueComponent('outline', 'logic-cannon', 'LogicCannon', [
	[
		'path',
		{
			d: 'M2 12q2 0 2-4h14q1.5 0 3-2v12q-1.5-2-3-2h-14q0-4-2-4M8 9v6M13 9v6M18 9v6',
			transform: 'translate(-5.5 8.5) rotate(-30)',
		},
	],
])
export const IconLogicMover = createVueComponent('outline', 'logic-mover', 'LogicMover', [
	[
		'rect',
		{
			x: '2',
			y: '8',
			width: '6',
			height: '8',
		},
		[
			h('animateTransform', {
				attributeName: 'transform',
				type: 'translate',
				values: '0 0; 14 0; 0 0',
				dur: '4s',
				repeatCount: 'indefinite',
			}),
		],
	] as unknown as IconNode[0],
	['path', { d: 'M2 8v8M22 8v8' }],
])
export const IconLogicRotator = createVueComponent('outline', 'logic-rotator', 'LogicRotator', [
	[
		'g',
		{
			transform: 'translate(12 12)',
		},
		[
			h(
				'path',
				{
					d: 'M10 0A10 10 0 0 1 9.239 3.827L4.619 1.913A5 5 0 0 1 1.913 4.619L3.827 9.239A10 10 0 0 1-3.827 9.239L-1.913 4.619A5 5 0 0 1-4.619 1.913L-9.239 3.827A10 10 0 0 1-9.239-3.827L-4.619-1.913A5 5 0 0 1-1.913-4.619L-3.827-9.239A10 10 0 0 1 3.827-9.239L1.913-4.619A5 5 0 0 1 4.619-1.913L9.239-3.827A10 10 0 0 1 10 0',
				},
				[
					h('animateTransform', {
						attributeName: 'transform',
						type: 'rotate',
						values: '0; 90',
						dur: '4s',
						repeatCount: 'indefinite',
					}),
				],
			),
		],
	] as unknown as IconNode[0],
])
export const IconLogicMoverA = createVueComponent('outline', 'logic-mover-a', 'LogicMoverA', [
	[
		'g',
		{},
		[
			h('animateTransform', {
				attributeName: 'transform',
				type: 'translate',
				values: '6 6; 18 6; 18 18; 6 18; 6 6',
				dur: '4s',
				repeatCount: 'indefinite',
			}),
			h('path', { d: 'M-3-4h6v8h-6z' }, [
				h('animateTransform', {
					attributeName: 'transform',
					type: 'rotate',
					values: '0; 360',
					dur: '8s',
					repeatCount: 'indefinite',
				}),
			]),
		],
	] as unknown as IconNode[0],
])
export const IconLogicMoverP = createVueComponent('outline', 'logic-mover-p', 'LogicMoverP', [
	[
		'path',
		{
			d: 'M5 8l3 8h-6z',
		},
		[
			h('animateTransform', {
				attributeName: 'transform',
				type: 'translate',
				values: '0 0; 14 0; 0 0',
				dur: '4s',
				repeatCount: 'indefinite',
			}),
		],
	] as unknown as IconNode[0],
	['path', { d: 'M2 8v8M22 8v8' }],
])
export const IconLogicMoverAP = createVueComponent('outline', 'logic-mover-ap', 'LogicMoverAP', [
	[
		'g',
		{},
		[
			h('animateTransform', {
				attributeName: 'transform',
				type: 'translate',
				values: '6 6; 18 6; 18 18; 6 18; 6 6',
				dur: '4s',
				repeatCount: 'indefinite',
			}),
			h('path', { d: 'M0 -4l3 8h-6z' }, [
				h('animateTransform', {
					attributeName: 'transform',
					type: 'rotate',
					values: '0; 360',
					dur: '8s',
					repeatCount: 'indefinite',
				}),
			]),
		],
	] as unknown as IconNode[0],
])
