import * as THREE from 'three'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'

import type { GhostCutout } from './ghostCutout.client'
import {
	type GhostLightingQuality,
	type GhostLightingRig,
	resolveGhostLightingQuality,
} from './ghostLighting.client'
import {
	GhostMaterialContributionPass,
	hideGhostLightingHelpers,
} from './ghostLightingPasses.client'
import { GhostReflectionRenderer } from './ghostReflections.client'
import { GhostVolumetricPass } from './ghostVolumetrics.client'

const hdrTarget = (depthBuffer = true) =>
	new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer })

// Performance filters edges and maps HDR to display space in one draw.
export class GhostPostprocessing {
	private readonly beauty = hdrTarget(false)
	private readonly reflection: GhostReflectionRenderer
	private readonly effects: GhostEffects | null
	private readonly fxaa: FullScreenQuad | null
	private readonly inverseSize = new THREE.Vector2()
	private readonly size = new THREE.Vector2()
	private disposed = false
	constructor(
		private readonly renderer: THREE.WebGLRenderer,
		scene: THREE.Scene,
		quality: GhostLightingQuality,
		cutout?: GhostCutout,
	) {
		this.reflection = new GhostReflectionRenderer(renderer, scene, quality, cutout)
		this.effects =
			quality === 'performance' ? null : new GhostEffects(renderer, scene, quality, cutout)
		this.fxaa = this.effects
			? null
			: new FullScreenQuad(
					new THREE.ShaderMaterial({
						uniforms: {
							tDiffuse: { value: this.beauty.texture },
							resolution: { value: this.inverseSize },
						},
						vertexShader: FXAAShader.vertexShader,
						fragmentShader: FXAAShader.fragmentShader
							.replace(
								'return dot( Sample( tex2D, uv ).rgb, vec3( 0.3, 0.59, 0.11 ) );',
								'float luma = dot(Sample(tex2D,uv).rgb,vec3(.3,.59,.11)); return sqrt(luma/(1.+luma));',
							)
							.replace(
								'gl_FragColor = ApplyFXAA( tDiffuse, resolution.xy, vUv );',
								'$&\n#include <tonemapping_fragment>\n#include <colorspace_fragment>',
							),
						depthTest: false,
						depthWrite: false,
					}),
				)
	}
	render(camera: THREE.Camera, target: THREE.Vector3, timestamp: number, rig: GhostLightingRig) {
		if (this.disposed) return
		const previous = this.renderer.getRenderTarget()
		try {
			const size = this.renderer.getDrawingBufferSize(this.size)
			this.beauty.setSize(size.x, size.y)
			this.inverseSize.set(1 / size.x, 1 / size.y)
			this.renderer.setRenderTarget(this.beauty)
			this.reflection.render(camera, target, timestamp)
			if (this.effects) this.effects.render(camera, rig, this.beauty, size)
			else {
				this.renderer.setRenderTarget(null)
				this.fxaa?.render(this.renderer)
			}
		} finally {
			this.renderer.setRenderTarget(previous)
		}
	}
	dispose() {
		if (this.disposed) return
		this.disposed = true
		this.beauty.dispose()
		this.reflection.dispose()
		this.effects?.dispose()
		this.fxaa?.material.dispose()
		this.fxaa?.dispose()
	}
}

class GhostEffects {
	private readonly settings
	private readonly smaa: SMAAPass | null
	private readonly combined = hdrTarget(false)
	private readonly emission = hdrTarget()

	private readonly beams = hdrTarget(false)
	private readonly depth: THREE.WebGLRenderTarget | null
	private readonly depthMaterial: THREE.MeshDepthMaterial | null
	private readonly emissionPass = new GhostMaterialContributionPass('emission')
	private readonly output = new OutputPass()

	private ao: GTAOPass | null = null
	private readonly bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.35, 0.5)
	private readonly volume: GhostVolumetricPass
	private readonly size = new THREE.Vector2()
	private readonly composite: THREE.ShaderMaterial
	private readonly uniforms = {
		beauty: { value: null as THREE.Texture | null },
		fullDepth: { value: null as THREE.DepthTexture | null },
		aoDepth: { value: null as THREE.Texture | null },
		inverseProjection: { value: new THREE.Matrix4() },
		ao: { value: null as THREE.Texture | null },
		glow: { value: null as THREE.Texture | null },
		beams: { value: null as THREE.Texture | null },
		hasBeams: { value: false },
	}
	private readonly quad: FullScreenQuad

	constructor(
		private readonly renderer: THREE.WebGLRenderer,
		private readonly scene: THREE.Scene,
		quality: Exclude<GhostLightingQuality, 'performance'>,
		private readonly cutout?: GhostCutout,
	) {
		this.settings = resolveGhostLightingQuality(quality)
		// Full-resolution GTAO already supplies beam depth on High Quality.
		this.depth =
			quality === 'balanced'
				? new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1) })
				: null
		this.depthMaterial = this.depth ? new THREE.MeshDepthMaterial() : null
		if (this.depthMaterial) cutout?.attach(this.depthMaterial)
		this.uniforms.fullDepth.value = this.depth?.depthTexture ?? null
		this.smaa = quality === 'quality' ? new SMAAPass() : null
		this.volume = new GhostVolumetricPass(this.settings.beamSteps)
		this.output.renderToScreen = true

		this.composite = new THREE.ShaderMaterial({
			defines: this.depth ? { UPSCALE_AO: 1 } : {},
			uniforms: this.uniforms,
			vertexShader:
				'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
			fragmentShader: `varying vec2 vUv;uniform sampler2D beauty,ao,glow,beams;uniform bool hasBeams;
#ifdef UPSCALE_AO
uniform sampler2D fullDepth,aoDepth;
uniform mat4 inverseProjection;
float viewDistance(float d){
 vec4 p=inverseProjection*vec4(0.,0.,d*2.-1.,1.);
 return abs(p.z/p.w);
}
// Reject neighbours across silhouettes, including background samples.
float contactAO(){
 float d=texture2D(fullDepth,vUv).r;
 if(d>=1.)return 1.;
 float z=viewDistance(d);
 vec2 size=vec2(textureSize(ao,0));
 vec2 pixel=vUv*size-.5;
 vec2 f=fract(pixel);
 float sum=0.,weight=0.;
 for(int y=0;y<2;y++)for(int x=0;x<2;x++){
 vec2 offset=vec2(x,y);
 vec2 uv=(floor(pixel)+offset+.5)/size;
 vec2 w=1.-abs(f-offset);
 float delta=abs(viewDistance(texture2D(aoDepth,uv).r)-z);
 float k=w.x*w.y*(1.-smoothstep(.05,.25+z*.002,delta));
 sum+=texture2D(ao,uv).r*k;
 weight+=k;
 }
 return weight>.001?sum/weight:1.;
}
#else
float contactAO(){return texture2D(ao,vUv).r;}
#endif
void main(){
 vec4 color=texture2D(beauty,vUv);
 color.rgb=color.rgb*mix(1.,contactAO(),.65)+texture2D(glow,vUv).rgb;
 if(hasBeams)color.rgb+=texture2D(beams,vUv).rgb;
 gl_FragColor=color;
}`,
			depthTest: false,
			depthWrite: false,
			toneMapped: false,
		})
		this.quad = new FullScreenQuad(this.composite)
	}
	render(
		camera: THREE.Camera,
		rig: GhostLightingRig,
		beauty: THREE.WebGLRenderTarget,
		size: THREE.Vector2,
	) {
		this.resize(camera, size)
		this.uniforms.beauty.value = beauty.texture
		if (this.ao) {
			const restore = hideGhostLightingHelpers(this.scene)
			const override = this.scene.overrideMaterial,
				background = this.scene.background
			try {
				this.scene.background = null
				if (this.depth && this.depthMaterial) {
					this.scene.overrideMaterial = this.depthMaterial
					this.renderer.setRenderTarget(this.depth)
					this.renderer.clear()
					this.renderer.render(this.scene, camera)
					this.scene.overrideMaterial = override
				}
				this.ao.camera = camera as THREE.PerspectiveCamera
				const perspective = camera instanceof THREE.PerspectiveCamera ? 1 : 0
				for (const material of [this.ao.gtaoMaterial, this.ao.pdMaterial]) {
					if (material.defines.PERSPECTIVE_CAMERA !== perspective) {
						material.defines.PERSPECTIVE_CAMERA = perspective
						material.needsUpdate = true
					}
				}
				this.ao.render(this.renderer, this.combined, beauty, 0, false)
			} finally {
				this.scene.overrideMaterial = override
				this.scene.background = background
				restore()
			}
			this.emissionPass.render(this.renderer, this.scene, camera, this.emission)
			this.bloom.render(this.renderer, this.combined, this.emission, 0, false)
			this.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse)
			this.uniforms.aoDepth.value = this.ao.depthTexture
			this.uniforms.hasBeams.value = rig.volumetricLights.length > 0
			if (this.uniforms.hasBeams.value)
				this.volume.render(
					this.renderer,
					camera,
					this.depth?.depthTexture ?? this.ao.depthTexture,
					rig,
					this.beams,
				)
			this.uniforms.ao.value = this.ao.pdRenderTarget.texture
			this.uniforms.glow.value = this.bloom.renderTargetsHorizontal[0]?.texture ?? null
			this.uniforms.beams.value = this.uniforms.hasBeams.value ? this.beams.texture : null
		}
		this.renderer.setRenderTarget(this.combined)
		this.quad.render(this.renderer)
		if (this.smaa) this.smaa.render(this.renderer, beauty, this.combined, 0, false)
		this.output.render(
			this.renderer,
			this.combined,
			this.smaa ? beauty : this.combined,
			0,
			false,
		)
	}
	private resize(camera: THREE.Camera, size: THREE.Vector2) {
		if (!this.ao && this.settings.aoScale) {
			this.ao = new GTAOPass(this.scene, camera as THREE.PerspectiveCamera)
			this.cutout?.attach(this.ao.normalMaterial)
			this.ao.output = GTAOPass.OUTPUT.Off
			this.ao.updateGtaoMaterial({
				radius: 2,
				distanceExponent: 2,
				thickness: 0.4,
				samples: 16,
			})
		}
		if (size.equals(this.size)) return
		this.size.copy(size)
		this.combined.setSize(size.x, size.y)
		this.depth?.setSize(size.x, size.y)
		this.smaa?.setSize(size.x, size.y)
		const width = Math.max(1, Math.ceil(size.x * this.settings.effectScale)),
			height = Math.max(1, Math.ceil(size.y * this.settings.effectScale))
		for (const buffer of [this.emission, this.beams]) buffer.setSize(width, height)
		this.bloom.setSize(width * 2, height * 2)
		this.ao?.setSize(
			Math.max(1, Math.ceil(size.x * this.settings.aoScale)),
			Math.max(1, Math.ceil(size.y * this.settings.aoScale)),
		)
	}
	dispose() {
		this.smaa?.dispose()
		this.ao?.dispose()
		this.bloom.dispose()
		this.volume.dispose()
		for (const target of [this.combined, this.emission, this.beams, this.depth])
			target?.dispose()
		this.depthMaterial?.dispose()
		this.emissionPass.dispose()
		this.composite.dispose()
		this.quad.dispose()
		this.output.dispose()
	}
}
