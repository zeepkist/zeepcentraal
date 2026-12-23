<template>
	<div
		ref="container"
		class="ghost-viewer relative aspect-video min-h-80 w-full overflow-hidden rounded-2xl border border-border bg-default shadow-sm"
	>
		<div ref="canvasHost" class="absolute inset-0" />
		<div ref="labelHost" class="pointer-events-none absolute inset-0 overflow-hidden" />
		<div class="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
			<UBadge color="neutral" variant="soft">
				{{ labels.frameRate(currentFrameRate, frameRate) }}
			</UBadge>
			<UBadge
				v-if="canLoadProtectedMeshes && showLevelGeometry && levelBlocks.length"
				color="neutral"
				variant="soft"
			>
				{{ labels.approximateGeometry }}
			</UBadge>
		</div>
		<div
			v-if="ghosts.length === 0"
			class="absolute inset-0 grid place-items-center bg-default/80 p-6 text-center"
		>
			<div>
				<TablerIcon name="ghost-3" class="mx-auto size-12 text-muted" />
				<p class="mt-3 font-semibold text-highlighted">{{ labels.emptyTitle }}</p>
				<p class="mt-1 max-w-md text-sm text-muted">{{ labels.emptyDescription }}</p>
			</div>
		</div>
		<div
			v-if="rendererError"
			class="absolute inset-0 grid place-items-center bg-default/90 p-6 text-center"
		>
			<UAlert
				color="error"
				:title="labels.unavailableTitle"
				:description="labels.unavailableDescription"
			/>
		</div>
		<div
			v-if="contextLost"
			class="absolute inset-0 grid place-items-center bg-default/90 p-6 text-center"
		>
			<UAlert
				color="warning"
				:title="labels.contextLostTitle"
				:description="labels.contextLostDescription"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import { useElementVisibility } from '@vueuse/core'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'

import type {
	GhostCameraMode,
	GhostGridModel,
	GhostLevelBlock,
	LoadedPlaybackGhost,
} from '~/types/ghost'
import { GhostFrameScheduler } from '~/utils/ghostFrameScheduler'
import { GhostLevelMeshRenderer } from '~/utils/ghostLevelMeshRenderer.client'
import { GhostLightingRig } from '~/utils/ghostLighting.client'
import { GhostMeshBatchRenderer, type GhostMeshDescriptor } from '~/utils/ghostMeshBatch.client'
import { GhostPostprocessing } from '~/utils/ghostPostprocessing.client'
import {
	buildGhostGrid,
	calculateGhostLabelWorldOffset,
	calculateIsometricCameraDepth,
	interpolateGhostFrame,
	orthographicWorldUnitsPerPixel,
	perspectiveWorldUnitsPerPixel,
	planGhostVisualReconciliation,
	rebaseGhostPosition,
	resolveGhostDisplayPosition,
	resolveGhostFrameTiming,
	resolveGhostRendererOptions,
	resolveGhostTrailSampleLimit,
	simplifyGhostTrailFrames,
} from '~/utils/ghostScene'
import { resolveGhostWheelColor } from '~/utils/ghostSoapbox'
import { ProtectedMeshLibrary } from '~/utils/protectedMeshLibrary.client'

type RenderQuality = 'performance' | 'balanced' | 'quality'

type GhostVisual = {
	ghost: LoadedPlaybackGhost
	revision: string
	group: THREE.Group
	label: HTMLElement | null
	labelObject: CSS2DObject | null
	labelHeight: number
	labelStagger: number
	trail: Line2
	trailGeometry: LineGeometry
	trailMaterial: LineMaterial
	trailTimes: number[]
}

const props = withDefaults(
	defineProps<{
		ghosts: LoadedPlaybackGhost[]
		levelId: number
		levelBlocks: GhostLevelBlock[]
		levelAssetUrl?: string
		validationOverlays?: Array<{ uid: string; vertices: number[][]; color: string }>
		paintMode?: 'physics' | 'material'
		showLevelGeometry?: boolean
		showGhostTrails?: boolean
		labelRecordIds?: number[]
		bulkMode?: boolean
		bulkGhostCount?: number
		sceneRevision?: number | string
		currentTime: number
		playing: boolean
		playbackRate: number
		loop: boolean
		selectedRecordId: number | null
		cameraMode: GhostCameraMode
		following: boolean
		frameRate: 30 | 60
		quality: RenderQuality
		labels: {
			frameRate: (current: number, target: number) => string
			approximateGeometry: string
			emptyTitle: string
			emptyDescription: string
			contextLostTitle: string
			contextLostDescription: string
			unavailableTitle: string
			unavailableDescription: string
		}
	}>(),
	{
		bulkMode: false,
		sceneRevision: 0,
		paintMode: 'material',
		showLevelGeometry: true,
		showGhostTrails: true,
		validationOverlays: () => [],
	},
)

const emit = defineEmits<{
	'update:currentTime': [value: number]
	'update:playing': [value: boolean]
	'update:following': [value: boolean]
}>()

const canLoadProtectedMeshes = useGhostGeometryAccess()
const container = useTemplateRef('container')
const canvasHost = useTemplateRef('canvasHost')
const labelHost = useTemplateRef('labelHost')
const pageVisible = usePageVisibility()
const elementVisible = useElementVisibility(container, { initialValue: true })
const renderingVisible = computed(() => pageVisible.value && elementVisible.value)
const playbackDuration = computed(() =>
	props.ghosts.reduce((maximum, { record }) => Math.max(maximum, record.time), 0),
)
const contextLost = shallowRef(false)
const rendererError = shallowRef(false)
const currentFrameRate = shallowRef(0)

let reflections: GhostPostprocessing | null = null
let lighting: GhostLightingRig | null = null
let legacyLights = new THREE.Group()
let validationGeometry: THREE.Group | null = null
let renderer: THREE.WebGLRenderer | null = null
let labelRenderer: CSS2DRenderer | null = null
let scene: THREE.Scene | null = null
let orbitFog: THREE.Fog | null = null
let perspectiveCamera: THREE.PerspectiveCamera | null = null
let orthographicCamera: THREE.OrthographicCamera | null = null
let controls: OrbitControls | null = null
let resizeObserver: ResizeObserver | null = null
let frameScheduler: GhostFrameScheduler | null = null
let framePhase: number | null = null
let lastPlaybackAt: number | null = null
let lastEmittedPlaybackTime: number | null = null
let frameRateWindowStartedAt = 0
let renderedFrameCount = 0
let renderRequested = true
let ghostStateDirty = true
let labelHeightsDirty = true
let grid: GhostGridModel | null = null
let visuals = new Map<number, GhostVisual>()
let ghostMeshBatch: GhostMeshBatchRenderer | null = null
let levelMeshRenderer: GhostLevelMeshRenderer | null = null
let protectedMeshLibrary: ProtectedMeshLibrary | null = null
let viewerMounted = false
let orthographicVertical = 45
const isometricCameraDirection = new THREE.Vector3(1, 1, 1).normalize()
const ragdollEuler = new THREE.Euler()
const ragdollQuaternion = new THREE.Quaternion()
const ragdollMatrix = new THREE.Matrix4()
const selectedDelta = new THREE.Vector3()

const activeCamera = () =>
	props.cameraMode === 'isometric' ? orthographicCamera : perspectiveCamera

onMounted(() => {
	viewerMounted = true
	frameScheduler = new GhostFrameScheduler(
		(callback) => requestAnimationFrame(callback),
		(handle) => cancelAnimationFrame(handle),
		renderLoop,
	)
	if (!createScene()) return
	createGhosts()
	loadProtectedGhostModels()
	invalidateGhostState()
})

watch(
	() => props.ghosts,
	() => {
		if (props.bulkMode) reconcileGhosts()
		else createGhosts()
	},
	{ deep: false },
)

watch(
	() => props.currentTime,
	(value) => {
		if (value !== lastEmittedPlaybackTime) reflections?.markDirty(true)
		lastEmittedPlaybackTime = null
		invalidateGhostState()
	},
)

watch(
	() => props.playing,
	() => {
		resetFrameClock()
		invalidateGhostState()
	},
)

watch(
	() => props.frameRate,
	() => {
		resetFrameClock()
		invalidateRender()
	},
)

watch(renderingVisible, (visible) => {
	if (visible) {
		resetFrameClock()
		invalidateGhostState()
	} else suspendRendering()
})

watch(
	() => props.bulkMode,
	() => {
		createGhosts()
	},
)

watch(
	() => props.labelRecordIds,
	() => syncGhostLabels(),
	{ deep: false },
)

watch(
	() => props.sceneRevision,
	() => {
		if (props.bulkMode) reconcileGhosts()
		else createGhosts()
	},
)

watch(
	() => props.bulkGhostCount,
	() => {
		if (props.bulkMode) refreshGhostTrails()
	},
)

watch(
	() => props.levelId,
	() => {
		createLevelGeometry()
		loadProtectedGhostModels()
	},
)

watch(canLoadProtectedMeshes, (canLoad) => {
	configureReflections()
	if (!canLoad) {
		levelMeshRenderer?.clear()
		invalidateRender()
		return
	}
	createLevelGeometry()
	loadProtectedGhostModels()
})

watch(
	() => props.levelBlocks,
	() => {
		if (props.bulkMode) createGhosts()
		else createLevelGeometry()
	},
	{ deep: false },
)

watch(
	() => props.showLevelGeometry,
	() => {
		createLevelGeometry()
		configureReflections()
	},
)

watch(
	() => props.paintMode,
	() => {
		levelMeshRenderer?.setPaintMode(props.paintMode)
		configureReflections()
		invalidateRender()
	},
)

watch(
	() => props.showGhostTrails,
	() => syncGhostTrailVisibility(),
)

watch(
	() => props.cameraMode,
	() => configureControls(),
)

watch(
	() => props.selectedRecordId,
	() => {
		updateSelection()
		invalidateGhostState()
	},
)

watch(
	() => props.quality,
	() => {
		if (renderer) replaceRenderer()
		refreshGhostTrails()
		resetFrameClock()
		invalidateRender()
	},
)

onBeforeUnmount(() => {
	viewerMounted = false
	disposeScene()
})

function createScene() {
	const host = canvasHost.value
	const labels = labelHost.value
	if (!host || !labels) return false
	if (!replaceRenderer()) return false

	labelRenderer = new CSS2DRenderer({ element: labels })
	labelRenderer.setSize(host.clientWidth, host.clientHeight)

	scene = new THREE.Scene()
	protectedMeshLibrary = new ProtectedMeshLibrary()
	ghostMeshBatch = new GhostMeshBatchRenderer(scene)
	levelMeshRenderer = new GhostLevelMeshRenderer(
		scene,
		{ library: protectedMeshLibrary },
		resolveCssColor('--ui-text-muted', '#a8a29e'),
	)
	levelMeshRenderer.setPaintMode(props.paintMode)
	orbitFog = new THREE.Fog(resolveCssColor('--ui-bg', '#0c0a09'), 350, 1_500)
	scene.fog = orbitFog
	legacyLights = new THREE.Group()
	legacyLights.add(new THREE.HemisphereLight(0xffffff, 0x292524, 2.1))
	const keyLight = new THREE.DirectionalLight(0xffffff, 2.5)
	keyLight.position.set(80, 120, 40)
	legacyLights.add(keyLight)
	scene.add(legacyLights)
	configureReflections()

	perspectiveCamera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 5_000)
	perspectiveCamera.position.set(35, 24, 35)
	orthographicCamera = new THREE.OrthographicCamera(-40, 40, 22.5, -22.5, 0.1, 5_000)
	orthographicCamera.position.set(70, 70, 70)
	orthographicCamera.lookAt(0, 0, 0)
	configureControls()
	configureRendererQuality()
	resizeObserver = new ResizeObserver(resize)
	resizeObserver.observe(host)
	resize()
	return true
}

function replaceRenderer() {
	const host = canvasHost.value
	if (!host) return false
	const quality = props.quality
	const options = resolveGhostRendererOptions(quality)
	const previous = renderer
	let candidate: THREE.WebGLRenderer
	try {
		candidate = new THREE.WebGLRenderer({
			alpha: false,
			...options,
		})
	} catch {
		if (!renderer) rendererError.value = true
		return false
	}
	candidate.outputColorSpace = THREE.SRGBColorSpace
	candidate.domElement.addEventListener('webglcontextlost', onContextLost)
	candidate.domElement.addEventListener('webglcontextrestored', onContextRestored)
	reflections?.dispose()
	reflections = null
	lighting?.dispose()
	lighting = null
	renderer = candidate
	configureReflections()
	rendererError.value = false
	contextLost.value = false
	host.replaceChildren(candidate.domElement)
	if (controls) {
		controls.disconnect()
		controls.connect(candidate.domElement)
	}
	configureRendererQuality()
	resize()
	if (previous) {
		previous.domElement.removeEventListener('webglcontextlost', onContextLost)
		previous.domElement.removeEventListener('webglcontextrestored', onContextRestored)
		previous.dispose()
	}
	invalidateRender()
	return true
}

function configureReflections() {
	reflections?.dispose()
	reflections = null
	lighting?.dispose()
	lighting = null
	if (scene) scene.fog = props.cameraMode === 'isometric' ? null : orbitFog
	if (
		renderer &&
		scene &&
		canLoadProtectedMeshes.value &&
		props.showLevelGeometry &&
		props.paintMode === 'material'
	) {
		lighting = new GhostLightingRig(renderer, scene, props.quality, legacyLights)
		lighting.setLevel(levelMeshRenderer?.getLighting(), grid?.origin ?? { x: 0, y: 0, z: 0 })
		reflections = new GhostPostprocessing(renderer, scene, props.quality)
	}
}

function configureControls() {
	controls?.removeEventListener('change', invalidateRender)
	controls?.dispose()
	const camera = activeCamera()
	const canvas = renderer?.domElement
	if (!camera || !canvas) return
	if (scene && !lighting) scene.fog = props.cameraMode === 'isometric' ? null : orbitFog
	controls = new OrbitControls(camera, canvas)
	controls.enableDamping = true
	controls.dampingFactor = 0.08
	controls.maxDistance = 1_200
	controls.enablePan = true
	controls.mouseButtons.RIGHT = THREE.MOUSE.PAN
	controls.touches.TWO = THREE.TOUCH.DOLLY_PAN
	controls.addEventListener('change', invalidateRender)
	if (props.cameraMode === 'isometric') {
		controls.enableRotate = false
		controls.screenSpacePanning = true
		controls.mouseButtons.LEFT = THREE.MOUSE.PAN
		controls.addEventListener('start', detachIsometricFollow)
	} else {
		controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE
	}
	frameSelected()
	invalidateRender()
}

function detachIsometricFollow() {
	if (props.cameraMode === 'isometric' && props.following) emit('update:following', false)
}

function configureRendererQuality() {
	if (!renderer) return
	const maximumDpr = props.quality === 'performance' ? 1 : props.quality === 'balanced' ? 1.5 : 2
	renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, maximumDpr))
}

function createGhosts() {
	if (!scene) return
	for (const visual of visuals.values()) disposeVisual(visual)
	visuals.clear()
	removeNamedObject('ghost-grid')
	grid = buildSceneGrid()
	createGrid(grid)
	createLevelGeometry()

	for (const [visualIndex, loaded] of props.ghosts.entries()) {
		addGhostVisual(loaded, visualIndex)
	}
	configureGhostMeshes()
	updateSelection()
	resize()
	frameRoute()
	invalidateGhostState()
}

function buildSceneGrid() {
	if (props.bulkMode) {
		if (props.levelBlocks.length > 0) {
			return buildGhostGrid([
				props.levelBlocks.map((block, index) => ({
					time: index,
					position: block.position,
				})),
			])
		}
		const first = props.ghosts[0]
		return buildGhostGrid(first ? [resolveDisplayFrames(first)] : [])
	}
	return buildGhostGrid(props.ghosts.map(resolveDisplayFrames))
}

function resolveDisplayFrames({ ghost }: LoadedPlaybackGhost) {
	return ghost.frames.map((frame) => ({
		...frame,
		position: resolveGhostDisplayPosition(frame),
	}))
}

function reconcileGhosts() {
	if (!scene) return
	if (!grid) {
		grid = buildSceneGrid()
		createGrid(grid)
		createLevelGeometry()
	}
	const desired = props.ghosts.map((loaded) => ({
		recordId: loaded.record.recordId,
		revision: visualRevision(loaded),
	}))
	const reconciliation = planGhostVisualReconciliation(
		[...visuals.values()].map((visual) => ({
			recordId: visual.ghost.record.recordId,
			revision: visual.revision,
		})),
		desired,
	)
	for (const recordId of reconciliation.remove) {
		const visual = visuals.get(recordId)
		if (!visual) continue
		disposeVisual(visual)
		visuals.delete(recordId)
	}
	const desiredCreates = new Set(reconciliation.create.map(({ recordId }) => recordId))
	for (const [visualIndex, loaded] of props.ghosts.entries()) {
		if (desiredCreates.has(loaded.record.recordId)) addGhostVisual(loaded, visualIndex)
		else {
			const visual = visuals.get(loaded.record.recordId)
			if (visual) visual.labelStagger = visualIndex % 4
		}
	}
	configureGhostMeshes()
	syncGhostLabels()
	updateSelection()
	resize()
	invalidateGhostState()
}

function addGhostVisual(loaded: LoadedPlaybackGhost, visualIndex: number) {
	if (!scene) return
	const group = new THREE.Group()
	group.name = `ghost-${loaded.record.recordId}`
	const label = isLabeledGhost(loaded.record.recordId) ? createGhostLabel(loaded) : null
	const labelObject = label ? new CSS2DObject(label) : null
	labelObject?.position.set(0, 2.8, 0)

	const { trail, geometry, material, times } = createTrail(loaded)
	scene.add(trail)
	if (labelObject) scene.add(labelObject)
	visuals.set(loaded.record.recordId, {
		ghost: loaded,
		revision: visualRevision(loaded),
		group,
		label,
		labelObject,
		labelHeight: 24,
		labelStagger: visualIndex % 4,
		trail,
		trailGeometry: geometry,
		trailMaterial: material,
		trailTimes: times,
	})
	if (label) labelHeightsDirty = true
}

function configureGhostMeshes() {
	const descriptors: GhostMeshDescriptor[] = props.ghosts.map(({ record, identity }) => ({
		recordId: record.recordId,
		bodyColor: identity.bodyColor,
		isWorldRecord: identity.isWorldRecord,
	}))
	ghostMeshBatch?.configure(descriptors)
}

function refreshGhostTrails() {
	if (!scene || !grid) return
	for (const visual of visuals.values()) {
		visual.trailGeometry.dispose()
		visual.trailMaterial.dispose()
		scene.remove(visual.trail)
		const { trail, geometry, material, times } = createTrail(visual.ghost)
		visual.trail = trail
		visual.trailGeometry = geometry
		visual.trailMaterial = material
		visual.trailTimes = times
		scene.add(trail)
	}
	resize()
	invalidateGhostState()
}

function createGhostLabel(loaded: LoadedPlaybackGhost) {
	const label = document.createElement('div')
	label.className =
		'pointer-events-none whitespace-nowrap rounded-md border bg-default/90 px-2 py-1 text-xs font-bold text-highlighted shadow-sm backdrop-blur'
	label.textContent = loaded.identity.label
	label.style.borderColor = loaded.identity.bodyColor
	return label
}

function isLabeledGhost(recordId: number) {
	return props.labelRecordIds === undefined || props.labelRecordIds.includes(recordId)
}

function syncGhostLabels() {
	if (!scene) return
	for (const visual of visuals.values()) {
		const shouldLabel = isLabeledGhost(visual.ghost.record.recordId)
		if (shouldLabel && !visual.label) {
			visual.label = createGhostLabel(visual.ghost)
			visual.labelObject = new CSS2DObject(visual.label)
			visual.labelObject.position.set(0, 2.8, 0)
			scene.add(visual.labelObject)
			labelHeightsDirty = true
		} else if (!shouldLabel && visual.label) {
			visual.label.remove()
			if (visual.labelObject) scene.remove(visual.labelObject)
			visual.label = null
			visual.labelObject = null
		}
	}
	invalidateGhostState()
}

function visualRevision(loaded: LoadedPlaybackGhost) {
	return [
		loaded.record.mediaRevision ?? '',
		loaded.ghost.version,
		loaded.ghost.frames.length,
		loaded.identity.label,
		loaded.identity.bodyColor,
		loaded.identity.isWorldRecord,
		loaded.identity.userRunOrdinal ?? '',
	].join(':')
}

function createLevelGeometry() {
	createValidationGeometry()
	if (!canLoadProtectedMeshes.value || !props.showLevelGeometry) {
		levelMeshRenderer?.clear()
		invalidateRender()
		return
	}
	if (!grid) return
	invalidateRender()
	void levelMeshRenderer
		?.render(props.levelId, props.levelBlocks, grid.origin, props.levelAssetUrl)
		.then(() => {
			if (viewerMounted) {
				configureReflections()
				invalidateRender()
			}
		})
}

watch(
	() => props.validationOverlays,
	() => {
		createValidationGeometry()
		invalidateRender()
	},
)

function createValidationGeometry() {
	if (validationGeometry) {
		validationGeometry.traverse(disposeObject)
		scene?.remove(validationGeometry)
		validationGeometry = null
	}
	if (!scene || !grid || !props.validationOverlays.length) return
	validationGeometry = new THREE.Group()
	for (const overlay of props.validationOverlays) {
		const origin = grid.origin
		const points = overlay.vertices.map(([x = 0, y = 0, z = 0]) => {
			const position = rebaseGhostPosition({ x, y, z }, origin)
			return new THREE.Vector3(position.x, position.y, position.z)
		})
		if (points.length < 4) continue
		const hull = new ConvexGeometry(points)
		const wire = new THREE.LineSegments(
			new THREE.WireframeGeometry(hull),
			new THREE.LineBasicMaterial({ color: overlay.color, transparent: true, opacity: 0.8 }),
		)
		hull.dispose()
		wire.name = overlay.uid
		validationGeometry.add(wire)
	}
	scene.add(validationGeometry)
}

function loadProtectedGhostModels() {
	void protectedMeshLibrary
		?.loadGhostModels()
		.then((ghostModels) => {
			if (!viewerMounted) return
			ghostMeshBatch?.setModelGeometries(ghostModels)
			reflections?.markDirty(true)
			invalidateGhostState()
		})
		.catch(() => undefined)
}

function syncGhostTrailVisibility() {
	for (const visual of visuals.values()) {
		visual.trail.visible = props.showGhostTrails
		if (!props.showGhostTrails) visual.trailGeometry.instanceCount = 0
	}
	invalidateGhostState()
}

function createTrail(loaded: LoadedPlaybackGhost) {
	const ghostCount = props.bulkMode
		? Math.max(props.ghosts.length, props.bulkGhostCount ?? 0)
		: props.ghosts.length
	const maximum = resolveGhostTrailSampleLimit(props.quality, ghostCount, props.bulkMode)
	const positions: number[] = []
	const times: number[] = []
	for (const frame of simplifyGhostTrailFrames(loaded.ghost.frames, props.quality, maximum)) {
		if (!grid) continue
		const position = rebaseGhostPosition(resolveGhostDisplayPosition(frame), grid.origin)
		positions.push(position.x, position.y + 0.1, position.z)
		times.push(frame.time)
	}
	const geometry = new LineGeometry()
	geometry.setPositions(positions)
	const material = new LineMaterial({
		color: new THREE.Color(loaded.identity.bodyColor).getHex(),
		linewidth: loaded.identity.isWorldRecord ? 4 : 2.5,
		transparent: true,
		opacity: loaded.identity.isWorldRecord ? 0.9 : 0.65,
		dashed: (loaded.identity.userRunOrdinal ?? 0) > 1,
		dashSize: 5,
		gapSize: Math.min(8, 2 + (loaded.identity.userRunOrdinal ?? 0)),
	})
	const trail = new Line2(geometry, material)
	trail.matrixAutoUpdate = false
	trail.updateMatrix()
	trail.visible = props.showGhostTrails
	trail.computeLineDistances()
	geometry.instanceCount = 0
	return { trail, geometry, material, times }
}

function createGrid(model: GhostGridModel) {
	if (!scene) return
	const group = new THREE.Group()
	group.name = 'ghost-grid'
	const minorColor = resolveCssColor('--ui-border', '#44403c')
	const primaryColor = resolveCssColor('--ui-primary', '#facc15')
	group.add(
		createGridLines(model.minorX, model.minimumZ, model.maximumZ, true, minorColor, 0.28),
		createGridLines(model.minorZ, model.minimumX, model.maximumX, false, minorColor, 0.28),
		createGridLines(model.majorX, model.minimumZ, model.maximumZ, true, primaryColor, 0.3),
		createGridLines(model.majorZ, model.minimumX, model.maximumX, false, primaryColor, 0.3),
	)
	group.matrixAutoUpdate = false
	group.updateMatrix()
	scene.add(group)
	invalidateRender()
}

function createGridLines(
	values: number[],
	minimum: number,
	maximum: number,
	xAxis: boolean,
	color: string,
	opacity: number,
) {
	const positions: number[] = []
	for (const value of values) {
		positions.push(
			xAxis ? value : minimum,
			0,
			xAxis ? minimum : value,
			xAxis ? value : maximum,
			0,
			xAxis ? maximum : value,
		)
	}
	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
	const lines = new THREE.LineSegments(
		geometry,
		new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
	)
	lines.matrixAutoUpdate = false
	lines.updateMatrix()
	return lines
}

function invalidateRender() {
	reflections?.markDirty()
	renderRequested = true
	if (!viewerMounted || !renderingVisible.value || contextLost.value) return
	frameScheduler?.request()
}

function invalidateGhostState() {
	reflections?.markDirty(!props.playing)
	ghostStateDirty = true
	invalidateRender()
}

function suspendRendering() {
	frameScheduler?.cancel()
	resetFrameClock()
}

function resetFrameClock() {
	framePhase = null
	lastPlaybackAt = null
	frameRateWindowStartedAt = 0
	renderedFrameCount = 0
	currentFrameRate.value = 0
}

function renderLoop(timestamp: number) {
	if (!viewerMounted || !renderingVisible.value || contextLost.value) {
		resetFrameClock()
		return
	}
	const timing = resolveGhostFrameTiming(framePhase, timestamp, props.frameRate)
	framePhase = timing.framePhase
	if (!timing.frameDue) {
		if (props.playing || renderRequested) frameScheduler?.request()
		return
	}

	const requested = renderRequested
	renderRequested = false
	const controlsChanged = controls?.update() ?? false
	let playbackTime = props.currentTime
	if (props.playing) {
		const delta = Math.min(
			0.1,
			lastPlaybackAt === null ? 0 : (timestamp - lastPlaybackAt) / 1_000,
		)
		lastPlaybackAt = timestamp
		const next = props.currentTime + delta * props.playbackRate
		if (next >= playbackDuration.value) {
			playbackTime = props.loop ? 0 : playbackDuration.value
			lastEmittedPlaybackTime = playbackTime
			emit('update:currentTime', playbackTime)
			if (!props.loop) emit('update:playing', false)
		} else {
			playbackTime = next
			lastEmittedPlaybackTime = next
			emit('update:currentTime', playbackTime)
		}
		ghostStateDirty = true
	} else lastPlaybackAt = null

	const updateRequired = ghostStateDirty
	if (updateRequired) {
		updateGhosts(playbackTime)
		ghostStateDirty = false
	} else if (requested || controlsChanged) updateGhostLabelPositions()

	const camera = activeCamera()
	const shouldRender = requested || updateRequired || controlsChanged || props.playing
	if (shouldRender && renderer && labelRenderer && scene && camera) {
		levelMeshRenderer?.prepare(camera)
		lighting?.prepare(
			camera,
			controls?.target ?? new THREE.Vector3(),
			levelMeshRenderer?.getBounds() ?? new THREE.Box3(),
		)
		if (updateRequired || controlsChanged)
			reflections?.markDirty(!props.playing && !controlsChanged)
		if (reflections && lighting)
			reflections.render(camera, controls?.target ?? new THREE.Vector3(), timestamp, lighting)
		else renderer.render(scene, camera)
		labelRenderer.render(scene, camera)
		if (labelHeightsDirty && syncGhostLabelHeights()) {
			updateGhostLabelPositions()
			invalidateRender()
		}
		recordRenderedFrame(timestamp)
	}

	if (props.playing || controlsChanged || renderRequested) frameScheduler?.request()
}

function recordRenderedFrame(timestamp: number) {
	if (!props.playing) {
		currentFrameRate.value = 0
		frameRateWindowStartedAt = 0
		renderedFrameCount = 0
		return
	}
	if (frameRateWindowStartedAt === 0) {
		frameRateWindowStartedAt = timestamp
		return
	}
	renderedFrameCount += 1
	const elapsed = timestamp - frameRateWindowStartedAt
	if (elapsed < 1_000) return
	currentFrameRate.value = Math.max(0, Math.round((renderedFrameCount * 1_000) / elapsed))
	frameRateWindowStartedAt = timestamp
	renderedFrameCount = 0
}

function updateGhosts(playbackTime: number) {
	if (!grid) return
	let hasSelectedDelta = false
	ghostMeshBatch?.beginFrame()
	for (const visual of visuals.values()) {
		const frame = interpolateGhostFrame(visual.ghost.ghost.frames, playbackTime)
		if (!frame) {
			ghostMeshBatch?.hide(visual.ghost.record.recordId)
			continue
		}
		const ragdollActive = frame.ragdoll === true
		const displayPosition = resolveGhostDisplayPosition(frame)
		const selected = visual.ghost.record.recordId === props.selectedRecordId
		const previousX = selected ? visual.group.position.x : 0
		const previousY = selected ? visual.group.position.y : 0
		const previousZ = selected ? visual.group.position.z : 0
		visual.group.position.set(
			displayPosition.x - grid.origin.x,
			displayPosition.y - grid.origin.y,
			-(displayPosition.z - grid.origin.z),
		)
		if (visual.label && visual.labelObject) updateLabelPosition(visual, visual.group.position)
		if (ragdollActive) visual.group.quaternion.identity()
		else if (frame.orientation) {
			visual.group.quaternion.set(
				-frame.orientation.x,
				-frame.orientation.y,
				frame.orientation.z,
				frame.orientation.w,
			)
		}
		visual.group.updateMatrix()
		let currentRagdollMatrix: THREE.Matrix4 | null = null
		if (ragdollActive) {
			if (frame.ragdollRotation) {
				ragdollEuler.set(
					THREE.MathUtils.degToRad(-frame.ragdollRotation.x),
					THREE.MathUtils.degToRad(-frame.ragdollRotation.y),
					THREE.MathUtils.degToRad(frame.ragdollRotation.z),
				)
				ragdollQuaternion.setFromEuler(ragdollEuler)
			} else ragdollQuaternion.identity()
			ragdollMatrix.compose(visual.group.position, ragdollQuaternion, visual.group.scale)
			currentRagdollMatrix = ragdollMatrix
		}
		ghostMeshBatch?.update(visual.ghost.record.recordId, {
			worldMatrix: visual.group.matrix,
			position: visual.group.position,
			ragdoll: ragdollActive,
			ragdollMatrix: currentRagdollMatrix,
			braking: frame.braking === true,
			paraglider: frame.paraglider === true,
			wheelState: frame.wheelState,
			wheelColor: resolveGhostWheelColor(frame),
		})
		if (props.showGhostTrails) {
			const segments = upperBound(visual.trailTimes, playbackTime)
			visual.trailGeometry.instanceCount = Math.max(0, segments - 1)
		} else visual.trailGeometry.instanceCount = 0
		if (selected) {
			selectedDelta.set(
				visual.group.position.x - previousX,
				visual.group.position.y - previousY,
				visual.group.position.z - previousZ,
			)
			hasSelectedDelta = true
		}
	}
	ghostMeshBatch?.commitFrame()
	if (props.following && hasSelectedDelta && controls && activeCamera()) {
		activeCamera()?.position.add(selectedDelta)
		controls.target.add(selectedDelta)
	}
}

function updateGhostLabelPositions() {
	for (const visual of visuals.values()) {
		if (visual.label && visual.labelObject) updateLabelPosition(visual, visual.group.position)
	}
}

function syncGhostLabelHeights() {
	labelHeightsDirty = false
	let changed = false
	for (const visual of visuals.values()) {
		if (!visual.label) continue
		const height = visual.label.offsetHeight
		if (height <= 0 || height === visual.labelHeight) continue
		visual.labelHeight = height
		changed = true
	}
	return changed
}

function updateLabelPosition(visual: GhostVisual, position: { x: number; y: number; z: number }) {
	const camera = activeCamera()
	const host = canvasHost.value
	if (!camera || !host || !visual.label || !visual.labelObject) return
	const viewportHeight = Math.max(1, host.clientHeight)
	const worldUnitsPerPixel =
		camera instanceof THREE.PerspectiveCamera
			? perspectiveWorldUnitsPerPixel(
					camera.position.distanceTo(visual.group.position),
					camera.fov,
					viewportHeight,
				)
			: orthographicWorldUnitsPerPixel(
					camera.top - camera.bottom,
					camera.zoom,
					viewportHeight,
				)
	const offset = calculateGhostLabelWorldOffset(
		worldUnitsPerPixel,
		visual.labelHeight,
		visual.labelStagger,
	)
	visual.labelObject.position.set(position.x, position.y + offset, position.z)
}

function updateSelection() {
	for (const visual of visuals.values()) {
		const selected = visual.ghost.record.recordId === props.selectedRecordId
		visual.group.scale.setScalar(selected ? 1.08 : 1)
		if (visual.label) {
			visual.label.style.zIndex = selected
				? '3'
				: visual.ghost.identity.isWorldRecord
					? '2'
					: '1'
			visual.label.style.boxShadow = selected
				? `0 0 0 2px ${visual.ghost.identity.bodyColor}`
				: ''
		}
	}
}

function followSelected() {
	emit('update:following', true)
	frameSelected()
}

function frameSelected() {
	const selected = visuals.get(props.selectedRecordId ?? -1)
	const camera = activeCamera()
	if (!selected || !camera || !controls) return
	const target = selected.group.position.clone()
	controls.target.copy(target)
	if (props.cameraMode === 'isometric') {
		orthographicVertical = 45
		resize()
		positionIsometricCamera(target)
	} else camera.position.copy(target).add(new THREE.Vector3(16, 10, 16))
	controls.update()
	invalidateRender()
}

function frameRoute() {
	if (!grid || !controls) return
	const camera = activeCamera()
	if (!camera) return
	const width = grid.maximumX - grid.minimumX
	const depth = grid.maximumZ - grid.minimumZ
	const distance = Math.max(width, depth, 80)
	controls.target.set(0, 0, 0)
	if (camera instanceof THREE.PerspectiveCamera)
		camera.position.set(distance * 0.55, distance * 0.4, distance * 0.55)
	else {
		const host = canvasHost.value
		const aspect = host
			? Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight)
			: 16 / 9
		const routeHeight = grid.routeMaximum.y - grid.routeMinimum.y
		const projectedVertical = (width + 2 * routeHeight + depth) / Math.sqrt(6)
		orthographicVertical = Math.max(depth, width / aspect, projectedVertical, 80) * 1.2
		const target = new THREE.Vector3(
			(grid.routeMinimum.x + grid.routeMaximum.x) / 2,
			(grid.routeMinimum.y + grid.routeMaximum.y) / 2,
			(grid.routeMinimum.z + grid.routeMaximum.z) / 2,
		)
		controls.target.copy(target)
		resize()
		positionIsometricCamera(target)
	}
	controls.update()
	invalidateRender()
}

function positionIsometricCamera(target: THREE.Vector3) {
	if (!orthographicCamera || !grid) return
	const { distance, far } = calculateIsometricCameraDepth(grid)
	orthographicCamera.position.copy(target).addScaledVector(isometricCameraDirection, distance)
	orthographicCamera.far = far
	orthographicCamera.updateProjectionMatrix()
	if (controls) controls.maxDistance = Math.max(1_200, distance * 2)
}

function resize() {
	const host = canvasHost.value
	if (!host || !renderer || !labelRenderer || !perspectiveCamera || !orthographicCamera) return
	const width = Math.max(1, host.clientWidth)
	const height = Math.max(1, host.clientHeight)
	const aspect = width / height
	perspectiveCamera.aspect = aspect
	perspectiveCamera.updateProjectionMatrix()
	const vertical = orthographicVertical
	orthographicCamera.left = (-vertical * aspect) / 2
	orthographicCamera.right = (vertical * aspect) / 2
	orthographicCamera.top = vertical / 2
	orthographicCamera.bottom = -vertical / 2
	orthographicCamera.updateProjectionMatrix()
	renderer.setSize(width, height, false)
	labelRenderer.setSize(width, height)
	for (const visual of visuals.values()) visual.trailMaterial.resolution.set(width, height)
	invalidateRender()
}

function removeNamedObject(name: string) {
	const object = scene?.getObjectByName(name)
	if (!object || !scene) return
	object.traverse(disposeObject)
	scene.remove(object)
}

function disposeVisual(visual: GhostVisual) {
	visual.trailGeometry.dispose()
	visual.trailMaterial.dispose()
	visual.label?.remove()
	scene?.remove(visual.trail)
	if (visual.labelObject) scene?.remove(visual.labelObject)
}

function disposeObject(object: THREE.Object3D) {
	if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
		object.geometry.dispose()
		const materials = Array.isArray(object.material) ? object.material : [object.material]
		for (const material of materials) material.dispose()
	}
}

function disposeScene() {
	validationGeometry = null
	reflections?.dispose()
	reflections = null
	lighting?.dispose()
	lighting = null
	frameScheduler?.cancel()
	frameScheduler = null
	resizeObserver?.disconnect()
	controls?.removeEventListener('change', invalidateRender)
	controls?.dispose()
	for (const visual of visuals.values()) disposeVisual(visual)
	visuals.clear()
	ghostMeshBatch?.dispose()
	ghostMeshBatch = null
	levelMeshRenderer?.dispose()
	levelMeshRenderer = null
	protectedMeshLibrary?.dispose()
	protectedMeshLibrary = null
	if (scene) scene.traverse(disposeObject)
	renderer?.domElement.removeEventListener('webglcontextlost', onContextLost)
	renderer?.domElement.removeEventListener('webglcontextrestored', onContextRestored)
	renderer?.dispose()
	renderer?.domElement.remove()
	labelHost.value?.replaceChildren()
}

function onContextLost(event: Event) {
	event.preventDefault()
	contextLost.value = true
	reflections?.dispose()
	reflections = null
	lighting?.dispose()
	lighting = null
	suspendRendering()
}

function onContextRestored() {
	contextLost.value = false
	configureReflections()
	resetFrameClock()
	createGhosts()
	invalidateGhostState()
}

function resolveCssColor(variable: string, fallback: string) {
	const probe = document.createElement('span')
	probe.style.color = `var(${variable})`
	probe.style.display = 'none'
	document.body.append(probe)
	const value = getComputedStyle(probe).color || fallback
	probe.remove()
	return value
}

function upperBound(values: readonly number[], target: number) {
	let low = 0
	let high = values.length
	while (low < high) {
		const middle = Math.floor((low + high) / 2)
		if ((values[middle] ?? Number.POSITIVE_INFINITY) <= target) low = middle + 1
		else high = middle
	}
	return low
}

defineExpose({ frameRoute, followSelected, frameSelected })
</script>

<style>
.ghost-viewer canvas {
	display: block;
	width: 100%;
	height: 100%;
}
</style>
