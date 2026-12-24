import * as THREE from 'three'

export type GhostProbe = { position: THREE.Vector3; map: THREE.WebGLCubeRenderTarget }

// Place probes on actual instances, never the empty midpoint between distant track sections.
export function ghostProbePositions(scene: THREE.Scene, target: THREE.Vector3, limit: number) {
	const candidates: THREE.Vector3[] = []
	const fallback: THREE.Vector3[] = []
	const matrix = new THREE.Matrix4()
	scene.updateMatrixWorld(true)
	scene.traverseVisible((mesh) => {
		if (
			!(mesh instanceof THREE.Mesh) ||
			!mesh.userData.reflectionSource ||
			mesh.name.startsWith('ghost-model-')
		)
			return
		const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
		const points = materials.some(
			(m) => m instanceof THREE.MeshStandardMaterial && m.roughness < 0.65,
		)
			? candidates
			: fallback
		const geometry = mesh.geometry
		if (!geometry.boundingBox) geometry.computeBoundingBox()
		if (!geometry.boundingBox || geometry.boundingBox.isEmpty()) return
		const count = mesh instanceof THREE.InstancedMesh ? mesh.count : 1
		for (let i = 0; i < count; i++) {
			if (mesh instanceof THREE.InstancedMesh) {
				mesh.getMatrixAt(i, matrix)
				matrix.premultiply(mesh.matrixWorld)
			} else matrix.copy(mesh.matrixWorld)
			const box = geometry.boundingBox.clone().applyMatrix4(matrix)
			const center = box.getCenter(new THREE.Vector3())
			center.y = box.max.y + 2
			points.push(center)
			// Large surfaces can cross several probe regions.
			for (const axis of ['x', 'z'] as const)
				if (box.max[axis] - box.min[axis] > 64) {
					for (const edge of [box.min, box.max]) {
						const point = center.clone()
						point[axis] = THREE.MathUtils.lerp(center[axis], edge[axis], 0.8)
						points.push(point)
					}
				}
		}
	})
	const points = candidates.length ? candidates : fallback
	if (!points.length) return [target.clone().add(new THREE.Vector3(0, 2, 0))]
	const chosen = [
		points.reduce((a, b) =>
			a.distanceToSquared(target) <= b.distanceToSquared(target) ? a : b,
		),
	]
	while (chosen.length < limit) {
		let best: THREE.Vector3 | undefined
		let distance = 16
		for (const point of points) {
			let nearest = Infinity
			for (const other of chosen) nearest = Math.min(nearest, other.distanceToSquared(point))
			if (nearest > distance) {
				distance = nearest
				best = point
			}
		}
		if (!best) break
		chosen.push(best)
	}
	return chosen
}

// Only replace radiance. Diffuse irradiance and the authored specular subtraction stay unchanged.
export function blendGhostProbes(
	shader: THREE.WebGLProgramParametersWithUniforms,
	probes: GhostProbe[],
) {
	if (probes.length < 2) return
	let declarations = '',
		samples = ''
	for (const [i, probe] of probes.entries()) {
		shader.uniforms['probePosition' + i] = { value: probe.position }
		declarations += 'uniform vec3 probePosition' + i + ';\n'
		if (i) {
			shader.uniforms['probeMap' + i] = { value: probe.map.texture }
			declarations += 'uniform samplerCube probeMap' + i + ';\n'
		}
		samples += `{
 vec3 delta=worldPoint-probePosition${i};
 float weight=1./(4.+dot(delta,delta));
 radiance+=textureLod(${i ? 'probeMap' + i : 'envMap'},envMapRotation*reflectVec,lod)*weight;
 weightSum+=weight;
 }`
	}
	const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
		'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );',
		`vec3 worldPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
 float lod=roughnessToMip(roughness);
 vec4 radiance=vec4(0.);
 float weightSum=0.;
 ${samples}
 vec4 envMapColor=radiance/max(weightSum,1e-12);`,
	)
	shader.fragmentShader = shader.fragmentShader.replace(
		'#include <envmap_physical_pars_fragment>',
		declarations + chunk,
	)
}
