import * as THREE from 'three'

import {
	type ProtectedMeshMaterial,
	validateProtectedMeshMaterial,
} from '../../shared/protectedMeshFormat'
import { attachGhostSurface } from './ghostSurface.client'
export function createGhostNativeMaterial(descriptor: ProtectedMeshMaterial) {
	validateProtectedMeshMaterial(descriptor)
	const material = new THREE.MeshPhysicalMaterial({
		color: new THREE.Color().setRGB(...descriptor.color, THREE.SRGBColorSpace),
		opacity: descriptor.opacity,
		transparent: descriptor.transparent,
		depthWrite: !descriptor.transparent,
		roughness: descriptor.roughness,
		metalness: descriptor.metalness,
		side: descriptor.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
		envMapIntensity: 1,
		emissive: new THREE.Color().setRGB(
			...(descriptor.emissive ?? [0, 0, 0]),
			THREE.LinearSRGBColorSpace,
		),
	})
	const specular = new THREE.Color().setRGB(...descriptor.specular, THREE.SRGBColorSpace)
	material.onBeforeCompile = (shader) => {
		// Match Unity's legacy lamp attenuation without changing physics materials.
		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <lights_pars_begin>',
			THREE.ShaderChunk.lights_pars_begin.replace(
				'return distanceFalloff;',
				'return decayExponent == 0.0 && cutoffDistance > 0.0 ? pow2(saturate(1.0 - pow4(lightDistance / cutoffDistance))) / (1.0 + 25.0 * pow2(lightDistance / cutoffDistance)) : distanceFalloff;',
			),
		)
		if (descriptor.workflow !== 'specular') return
		// Unity specular workflow supplies F0 directly. Three's specularColor otherwise
		// multiplies dielectric F0, losing strong coloured reflections such as blue ice.
		shader.uniforms.unitySpecular = { value: specular }
		shader.fragmentShader = `uniform vec3 unitySpecular;\n${shader.fragmentShader}`.replace(
			'#include <lights_physical_fragment>',
			`#include <lights_physical_fragment>
				material.specularColor = unitySpecular;
				material.diffuseColor = diffuseColor.rgb * (1.0 - max(max(unitySpecular.r, unitySpecular.g), unitySpecular.b));`,
		)
	}
	if (descriptor.surface) attachGhostSurface(material, descriptor.surface)
	material.customProgramCacheKey = () =>
		`zeep-unity-lighting-v2-${descriptor.workflow}-${!!descriptor.surface}`
	material.userData.reflection = {
		roughness: descriptor.roughness,
		color:
			descriptor.workflow === 'specular'
				? specular
				: new THREE.Color(0.04, 0.04, 0.04).lerp(material.color, descriptor.metalness),
	}
	return material
}

type GlassOrder = {
	matrices: THREE.Matrix4[]
	direction: THREE.Vector3
	entries: Array<{ matrix: THREE.Matrix4; center: THREE.Vector3; depth: number; index: number }>
}
const glassOrders = new WeakMap<THREE.InstancedMesh, GlassOrder>()
const view = new THREE.Matrix4()

// Level instances are static. Translation adds the same depth to every instance.
// Only a change in view direction can change the sort order.
export function sortTransparentGhostInstances(
	mesh: THREE.InstancedMesh,
	matrices: THREE.Matrix4[],
	camera: THREE.Camera,
) {
	if (matrices.length < 2) return
	let order = glassOrders.get(mesh)
	if (!order || order.matrices !== matrices) {
		if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
		const center = mesh.geometry.boundingSphere?.center ?? new THREE.Vector3()
		order = {
			matrices,
			direction: new THREE.Vector3(),
			entries: matrices.map((matrix, index) => ({
				matrix,
				center: center.clone().applyMatrix4(matrix),
				depth: 0,
				index,
			})),
		}
		glassOrders.set(mesh, order)
	}
	const e = view.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld).elements
	const { direction, entries } = order
	if (direction.x === e[2] && direction.y === e[6] && direction.z === e[10]) return
	direction.set(e[2], e[6], e[10])
	for (const entry of entries) entry.depth = entry.center.dot(direction)
	entries.sort((a, b) => a.depth - b.depth || a.index - b.index)
	let index = 0
	for (const entry of entries) mesh.setMatrixAt(index++, entry.matrix)
	mesh.instanceMatrix.needsUpdate = true
}
