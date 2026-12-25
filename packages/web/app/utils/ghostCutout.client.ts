import * as THREE from 'three'

/** Project foreground fragments onto the plane through the selected ghost.
 * View-space distances keep the opening circular at every aspect ratio and zoom.
 */
export class GhostCutout {
	private readonly extras = Array.from({ length: 24 }, () => new THREE.Vector4())
	private readonly count = { value: 0 }

	updateGroup(points: readonly THREE.Vector3[], camera: THREE.Camera) {
		this.update(points[0])
		camera.updateMatrixWorld()
		const view = new THREE.Vector3()
		// Share openings for nearby cars. Bound fragment work in bulk replays.
		for (const point of points) {
			if (this.count.value === this.extras.length) break
			if (points[0] && point.distanceToSquared(points[0]) < 4) continue
			view.copy(point).applyMatrix4(camera.matrixWorldInverse)
			if (view.z >= 0) continue
			const radius = Math.max(4.375, -view.z * 0.018)
			let covered = false
			for (let i = 0; i < this.count.value; i++) {
				const p = this.extras[i]!
				if ((view.x - p.x) ** 2 + (view.y - p.y) ** 2 + (view.z - p.z) ** 2 < 4) {
					covered = true
					break
				}
			}
			if (!covered) this.extras[this.count.value++]!.set(view.x, view.y, view.z, radius)
		}
	}
	readonly target = new THREE.Vector4(0, 0, 0, 0)

	update(position?: THREE.Vector3) {
		this.count.value = 0
		if (position) this.target.set(position.x, position.y, position.z, 4.375)
		else this.target.w = 0
	}

	attach(material: THREE.Material) {
		const compile = material.onBeforeCompile.bind(material)
		const key = material.customProgramCacheKey()
		material.customProgramCacheKey = () => key + '-ghost-cutout'
		material.onBeforeCompile = (shader, renderer) => {
			compile(shader, renderer)
			shader.uniforms.ghostExtras = { value: this.extras }
			shader.uniforms.ghostCount = this.count
			shader.uniforms.ghostTarget = { value: this.target }
			shader.vertexShader =
				'uniform vec4 ghostTarget;\nvarying vec3 ghostPoint; varying vec4 ghostOffset;\nvarying vec3 ghostDelta;\n' +
				shader.vertexShader.replace(
					'#include <project_vertex>',
					`
 #include <project_vertex>
 ghostPoint=mvPosition.xyz;
 vec3 ghostView=(viewMatrix*vec4(ghostTarget.xyz,1.0)).xyz;
 ghostDelta=mvPosition.xyz-ghostView;
 float ghostPlane=isOrthographic ? 1.0 : -mvPosition.z;
 float ghostScale=isOrthographic ? 1.0 : -ghostView.z;
 ghostOffset=vec4(mvPosition.xy*ghostScale-ghostView.xy*ghostPlane, ghostPlane*ghostTarget.w, mvPosition.z-ghostView.z);
 if(ghostView.z>=0.0) ghostOffset.w=-1.0;
 `,
				)
			shader.fragmentShader =
				'uniform vec4 ghostExtras[24]; uniform int ghostCount; uniform vec4 ghostTarget;\n' +
				'varying vec3 ghostPoint; varying vec4 ghostOffset;\nvarying vec3 ghostDelta;\n' +
				shader.fragmentShader.replace(
					'#include <clipping_planes_fragment>',
					`
 #include <clipping_planes_fragment>
 // Screen derivatives give the camera-facing plane even on back faces.
 // Keep the road when the camera and ghost are on the same side of it.
 vec3 planeNormal = cross(dFdx(ghostDelta), dFdy(ghostDelta));
 if(ghostTarget.w>0.0){
 for(int i=0;i<ghostCount;i++){
 vec4 car=ghostExtras[i];
 vec3 delta=ghostPoint-car.xyz;
 if(delta.z<=0.0 || dot(planeNormal,delta)<=0.01*length(planeNormal))continue;
 float radius=length(ghostPoint.xy*(car.z/ghostPoint.z)-car.xy)/car.w;
 if(radius<1.0 && fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(0.06711056,0.00583715))))>=smoothstep(0.7,1.0,radius))discard;
 }
 }
 if(ghostOffset.w>0.0 && ghostOffset.z>0.0 &&
    dot(planeNormal, ghostDelta) > 0.01 * length(planeNormal)){
 float radial=length(ghostOffset.xy)/ghostOffset.z;
 float noise=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(0.06711056,0.00583715))));
 if(radial<1.0 && noise>=smoothstep(0.7,1.0,radial)) discard;
 }
 `,
				)
		}
	}
}
