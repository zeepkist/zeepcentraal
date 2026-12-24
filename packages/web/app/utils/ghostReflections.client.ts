import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { SSRPass } from 'three/addons/postprocessing/SSRPass.js'

import type { GhostCutout } from './ghostCutout.client'
import { GhostMaterialContributionPass } from './ghostLightingPasses.client'
import { type GhostProbe, ghostProbePositions } from './ghostProbes.client'
export type GhostReflectionQuality = 'performance' | 'balanced' | 'quality'

export function resolveGhostReflectionQuality(quality: GhostReflectionQuality) {
	return quality === 'quality'
		? { resolutionScale: 1, cubeSize: 256, probeCount: 4 }
		: quality === 'balanced'
			? { resolutionScale: 0.5, cubeSize: 128, probeCount: 3 }
			: { resolutionScale: 0, cubeSize: 64, probeCount: 2 }
}
export function isGhostReflectionSource(object: THREE.Object3D) {
	return (
		object instanceof THREE.Mesh &&
		(object.userData.reflectionSource === true || object.name.startsWith('ghost-model-'))
	)
}

function hideReflectionHelpers(scene: THREE.Scene, opaqueOnly = false, staticOnly = false) {
	const hidden: THREE.Object3D[] = []
	scene.traverse((object) => {
		if (!object.visible) return
		if (
			object instanceof THREE.Mesh ||
			object instanceof THREE.Line ||
			object instanceof THREE.Points ||
			object.type === 'CSS2DObject'
		) {
			const glass =
				object instanceof THREE.Mesh &&
				(Array.isArray(object.material)
					? object.material.some(
							(material) => material.transparent && material.userData.reflection,
						)
					: object.material.transparent && object.material.userData.reflection)
			if (
				(staticOnly && object.name.startsWith('ghost-model-')) ||
				!isGhostReflectionSource(object) ||
				(opaqueOnly && glass)
			) {
				object.visible = false
				hidden.push(object)
			}
		}
	})
	return () => {
		for (const object of hidden) object.visible = true
	}
}

// RGB carries linear F0; alpha carries roughness. Stock SSR's binary metalness
// mask cannot represent authored dielectric/specular materials.
class MaterialSSRPass extends SSRPass {
	private readonly masks = new Map<THREE.Material, THREE.ShaderMaterial>()
	constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
		super({ renderer, scene, camera, selects: [], groundReflector: null, width: 1, height: 1 })
		this.output = SSRPass.OUTPUT.SSR
		for (const target of [
			this.beautyRenderTarget,
			this.ssrRenderTarget,
			this.blurRenderTarget,
			this.blurRenderTarget2,
		])
			target.texture.type = THREE.HalfFloatType
		this.opacity = 0.85
		this.maxDistance = 160
		this.thickness = 0.15
		this.fresnel = false
		this.ssrMaterial.fragmentShader = this.ssrMaterial.fragmentShader
			.replace('void main(){', 'void main(){ gl_FragColor=vec4(0.);')
			.replace(
				'float metalness=texture2D(tMetalness,vUv).r;',
				'vec4 finish=texture2D(tMetalness,vUv); float metalness=max(max(finish.r,finish.g),finish.b);',
			)
			.replace(
				'if(metalness==0.) return;',
				'if(metalness==0. || finish.a<0. || finish.a>0.65) return;',
			)
			.replace(
				'gl_FragColor.xyz=reflectColor.xyz;',
				'float grazing=pow(1.-clamp(dot(-viewIncidentDir,viewNormal),0.,1.),5.); vec3 tint=mix(finish.rgb,vec3(1.),grazing); gl_FragColor.xyz=reflectColor.xyz*tint;',
			)
			// Negative roughness marks ghost hits. Static surfaces still occlude the ray.
			.replace('if(hit){', 'if(hit){ if(texture2D(tMetalness,uv).a>=0.) break;')
			.replace('gl_FragColor.a=op;', 'gl_FragColor.a=op*(1.-finish.a)*(1.-finish.a);')
		// Sky samples continue early. Derive ray depth from the actual pixel step.
		this.ssrMaterial.fragmentShader = this.ssrMaterial.fragmentShader
			.replace('float s=sStep;', '')
			.replace('s+=sStep;', '')
			.replace('if(i>=totalStep) break;', 'if(i>=totalStep) break; float s=i*sStep;')
			.replace(
				'gl_FragColor.a=op*',
				'vec2 edge=min(uv,1.-uv); gl_FragColor.a=smoothstep(0.,.025,min(edge.x,edge.y))*op*',
			)
		for (const material of [this.blurMaterial, this.blurMaterial2]) {
			material.uniforms.tFinish = { value: this.metalnessRenderTarget.texture }
			material.fragmentShader = material.fragmentShader
				.replace(
					'uniform sampler2D tDiffuse;',
					'uniform sampler2D tDiffuse; uniform sampler2D tFinish;',
				)
				.replace(
					'vec2 texelSize = ( 1.0 / resolution );',
					'vec2 texelSize = (1.0 / resolution) * (1.0 + 12.0 * max(0.,texture2D(tFinish,vUv).a));',
				)
				.replace('/a;', '/max(a,0.00001);')
		}
	}

	// Called by SSRPass. Glass never replaces underlying opaque reflection depth or normals.
	_renderOverride(
		renderer: THREE.WebGLRenderer,
		material: THREE.Material,
		target: THREE.WebGLRenderTarget,
	) {
		const restore = hideReflectionHelpers(this.scene, true)
		const previous = this.scene.overrideMaterial
		try {
			renderer.setRenderTarget(target)
			renderer.clear()
			this.scene.overrideMaterial = material
			renderer.render(this.scene, this.camera)
		} finally {
			this.scene.overrideMaterial = previous
			restore()
		}
	}

	_renderMetalness(
		renderer: THREE.WebGLRenderer,
		_material: THREE.Material,
		target: THREE.WebGLRenderTarget,
	) {
		const restore = hideReflectionHelpers(this.scene, true)
		const replaced: Array<{ mesh: THREE.Mesh; material: THREE.Material | THREE.Material[] }> =
			[]
		const background = this.scene.background
		const clearColor = renderer.getClearColor(new THREE.Color())
		const clearAlpha = renderer.getClearAlpha()
		try {
			this.scene.background = null
			this.scene.traverseVisible((object) => {
				if (!(object instanceof THREE.Mesh)) return
				replaced.push({ mesh: object, material: object.material })
				const ghost = object.name.startsWith('ghost-model-')
				object.material = Array.isArray(object.material)
					? object.material.map((material) => this.mask(material, ghost))
					: this.mask(object.material, ghost)
			})
			renderer.setRenderTarget(target)
			renderer.setClearColor(0, 0)
			renderer.clear()
			renderer.render(this.scene, this.camera)
		} finally {
			for (const entry of replaced) entry.mesh.material = entry.material
			this.scene.background = background
			renderer.setClearColor(clearColor, clearAlpha)
			restore()
		}
	}

	private mask(material: THREE.Material, ghost: boolean) {
		let mask = this.masks.get(material)
		if (!mask) {
			const finish = material.userData.reflection as
				{ color: THREE.Color; roughness: number } | undefined
			mask = new THREE.ShaderMaterial({
				uniforms: {
					finish: {
						value: new THREE.Vector4(
							finish?.color.r ?? 0,
							finish?.color.g ?? 0,
							finish?.color.b ?? 0,
							ghost ? -1 : (finish?.roughness ?? 1),
						),
					},
				},
				vertexShader: `void main(){vec4 p=vec4(position,1.);
				#ifdef USE_INSTANCING
				p=instanceMatrix*p;
				#endif
				gl_Position=projectionMatrix*modelViewMatrix*p;}`,
				fragmentShader: 'uniform vec4 finish; void main(){gl_FragColor=finish;}',
				side: material.side,
			})
			this.masks.set(material, mask)
		}
		return mask
	}

	updateCamera(camera: THREE.Camera) {
		this.camera = camera
		const depthCamera = camera as THREE.PerspectiveCamera | THREE.OrthographicCamera
		const perspective = camera instanceof THREE.PerspectiveCamera
		if (this.ssrMaterial.defines.PERSPECTIVE_CAMERA !== perspective) {
			this.ssrMaterial.defines.PERSPECTIVE_CAMERA = perspective
			this.ssrMaterial.needsUpdate = true
		}
		for (const material of [this.ssrMaterial, this.depthRenderMaterial]) {
			if (material.uniforms.cameraNear) material.uniforms.cameraNear.value = depthCamera.near
			if (material.uniforms.cameraFar) material.uniforms.cameraFar.value = depthCamera.far
		}
		const projection = this.ssrMaterial.uniforms.cameraProjectionMatrix
		const inverse = this.ssrMaterial.uniforms.cameraInverseProjectionMatrix
		if (!projection || !inverse) throw new Error('SSR projection uniforms missing')
		projection.value.copy(camera.projectionMatrix)
		inverse.value.copy(camera.projectionMatrixInverse)
	}

	override dispose() {
		super.dispose()
		// Upstream dispose omits ssrMaterial.
		this.ssrMaterial.dispose()
		for (const mask of this.masks.values()) mask.dispose()
		this.masks.clear()
	}
}

export class GhostReflectionRenderer {
	private readonly settings
	private readonly probes: GhostProbe[] = []
	private readonly bakedPass = new GhostMaterialContributionPass('environment', this.probes)
	private readonly previousEnvironment: THREE.Texture | null
	private readonly captureBackground: THREE.Scene['background']
	private pass: MaterialSSRPass | null = null
	private readonly beauty = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
	private reflection: THREE.WebGLRenderTarget | null = null
	private readonly frameSize = new THREE.Vector2()
	private readonly frustum = new THREE.Frustum()
	private readonly transform = new THREE.Matrix4()
	private readonly sphere = new THREE.Sphere()
	private readonly depthMaterials = new Map<THREE.Material, boolean>()
	private readonly environmentSpecular = new THREE.WebGLRenderTarget(1, 1, {
		type: THREE.HalfFloatType,
	})
	private readonly authoredSpecular = new THREE.WebGLRenderTarget(1, 1, {
		type: THREE.HalfFloatType,
	})
	private readonly specularPass = new GhostMaterialContributionPass('environment')
	private readonly composite: THREE.ShaderMaterial
	private readonly quad: FullScreenQuad
	private readonly size = new THREE.Vector2()
	private disposed = false

	constructor(
		private readonly renderer: THREE.WebGLRenderer,
		private readonly scene: THREE.Scene,
		quality: GhostReflectionQuality,
		private readonly cutout?: GhostCutout,
	) {
		this.settings = resolveGhostReflectionQuality(quality)
		this.previousEnvironment = scene.environment
		this.captureBackground = scene.background
		this.composite = new THREE.ShaderMaterial({
			uniforms: {
				beauty: { value: this.beauty.texture },
				reflection: { value: null },
				environmentSpecular: { value: this.environmentSpecular.texture },
				authoredSpecular: { value: this.authoredSpecular.texture },
				useSSR: { value: this.settings.resolutionScale > 0 },
			},
			vertexShader:
				'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
			fragmentShader: `uniform sampler2D beauty,reflection,environmentSpecular,authoredSpecular; uniform bool useSSR; varying vec2 vUv;
			void main(){vec4 base=texture2D(beauty,vUv);vec4 reflected=useSSR?texture2D(reflection,vUv):vec4(0.);
			vec3 authored=texture2D(authoredSpecular,vUv).rgb;
			vec3 environment=texture2D(environmentSpecular,vUv).rgb;
			gl_FragColor=vec4(max(vec3(0.),base.rgb-authored)+mix(environment,reflected.rgb,reflected.a),base.a);
			}`,
			depthTest: false,
			depthWrite: false,
			toneMapped: false,
		})
		this.quad = new FullScreenQuad(this.composite)
	}

	render(camera: THREE.Camera, target: THREE.Vector3, _timestamp: number) {
		if (this.disposed) return
		const previousTarget = this.renderer.getRenderTarget()
		try {
			if (!this.probes.length) this.bake(target)
			const size = this.renderer.getDrawingBufferSize(this.frameSize)
			if (!size.equals(this.size)) {
				this.size.copy(size)
				this.beauty.setSize(size.x, size.y)
				this.reflection?.setSize(size.x, size.y)
				this.environmentSpecular.setSize(size.x, size.y)
				this.authoredSpecular.setSize(size.x, size.y)
				this.pass?.setSize(size.x, size.y)
			}
			const useSSR = this.composite.uniforms.useSSR
			if (useSSR) useSSR.value = this.settings.resolutionScale > 0 && this.renderSSR(camera)
			this.renderer.setRenderTarget(this.beauty)
			this.renderer.render(this.scene, camera)
			this.specularPass.render(this.renderer, this.scene, camera, this.authoredSpecular)
			const authoredEnvironment = this.scene.environment
			try {
				// Probe position changes reflections only. Diffuse ambient stays authored in every main/SSR draw.
				this.scene.environment = this.probes[0]?.map.texture ?? authoredEnvironment
				this.bakedPass.render(this.renderer, this.scene, camera, this.environmentSpecular)
			} finally {
				this.scene.environment = authoredEnvironment
			}
			this.renderer.setRenderTarget(previousTarget)
			this.quad.render(this.renderer)
		} finally {
			this.renderer.setRenderTarget(previousTarget)
		}
	}

	private bake(target: THREE.Vector3) {
		const cube = new THREE.WebGLCubeRenderTarget(this.settings.cubeSize, {
			type: THREE.HalfFloatType,
		})
		const camera = new THREE.CubeCamera(0.1, 5000, cube)
		let pmrem: THREE.PMREMGenerator | undefined
		const restore = hideReflectionHelpers(this.scene, false, true)
		const { environment, background } = this.scene
		const radius = this.cutout?.target.w ?? 0
		if (this.cutout) this.cutout.target.w = 0
		try {
			this.scene.environment = this.previousEnvironment
			this.scene.background = this.captureBackground
			for (const position of ghostProbePositions(
				this.scene,
				target,
				this.settings.probeCount,
			)) {
				camera.position.copy(position)
				camera.update(this.renderer, this.scene)
				pmrem ??= new THREE.PMREMGenerator(this.renderer)
				this.probes.push({ position, map: pmrem.fromCubemap(cube.texture) })
			}
		} catch (error) {
			for (const probe of this.probes) probe.map.dispose()
			this.probes.length = 0
			throw error
		} finally {
			if (this.cutout) this.cutout.target.w = radius
			this.scene.environment = environment
			this.scene.background = background
			restore()
			cube.dispose()
			pmrem?.dispose()
		}
	}

	private intersects(mesh: THREE.Mesh) {
		if (!this.frustum.intersectsObject(mesh)) return false
		if (!(mesh instanceof THREE.InstancedMesh)) return true
		// A batch can straddle the view with all ghosts outside it.
		if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
		const bounds = mesh.geometry.boundingSphere
		if (!bounds) return true
		for (let i = 0; i < mesh.count; i++) {
			mesh.getMatrixAt(i, this.transform)
			this.sphere.copy(bounds).applyMatrix4(this.transform).applyMatrix4(mesh.matrixWorld)
			if (this.sphere.radius > 0 && this.frustum.intersectsSphere(this.sphere)) return true
		}
		return false
	}
	private renderSSR(camera: THREE.Camera) {
		camera.updateWorldMatrix(true, false)
		this.frustum.setFromProjectionMatrix(
			this.transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
		)
		const depthMaterials = this.depthMaterials
		this.scene.traverseVisible((object) => {
			if (!(object instanceof THREE.Mesh) || !object.name.startsWith('ghost-model-')) return
			if (!object.layers.test(camera.layers)) return
			object.updateWorldMatrix(true, false)
			if (!this.intersects(object)) return
			for (const material of Array.isArray(object.material)
				? object.material
				: [object.material]) {
				if (!depthMaterials.has(material)) depthMaterials.set(material, material.depthWrite)
				material.depthWrite = true
			}
		})
		if (!depthMaterials.size) return false
		const restore = hideReflectionHelpers(this.scene)
		try {
			if (!this.pass || !this.reflection) {
				this.pass = new MaterialSSRPass(this.renderer, this.scene, camera)
				this.pass.resolutionScale = this.settings.resolutionScale
				this.pass.setSize(this.size.x, this.size.y)
				this.reflection = new THREE.WebGLRenderTarget(this.size.x, this.size.y, {
					type: THREE.HalfFloatType,
					depthBuffer: false,
				})
				const sampler = this.composite.uniforms.reflection
				if (sampler) sampler.value = this.reflection.texture
			}
			this.pass.updateCamera(camera)
			this.pass.render(this.renderer, this.reflection, this.beauty, 0, false)
			return true
		} finally {
			for (const [material, depthWrite] of depthMaterials) material.depthWrite = depthWrite
			depthMaterials.clear()
			restore()
		}
	}

	dispose() {
		if (this.disposed) return
		this.disposed = true
		this.bakedPass.dispose()
		for (const probe of this.probes) probe.map.dispose()
		this.probes.length = 0

		this.pass?.dispose()
		this.beauty.dispose()
		this.reflection?.dispose()
		this.environmentSpecular.dispose()
		this.authoredSpecular.dispose()
		this.specularPass.dispose()
		this.composite.dispose()
		this.quad.dispose()
	}
}
