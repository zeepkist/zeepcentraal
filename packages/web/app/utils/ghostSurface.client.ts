import * as THREE from 'three'

import type { GhostSurface } from '../../shared/protectedMeshFormat'

const maps = new Map<GhostSurface, { texture: THREE.DataTexture; users: number }>()

// Sample a periodic height field with wrapping central differences. No game textures.
export function generateGhostNormals(surface: GhostSurface) {
	const size = 128
	const height = new Float32Array(size * size)
	const pixels = new Uint8Array(size * size * 4)
	let seed = 173
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
			const noise = seed / 4294967296 - 0.5
			const u = (x * Math.PI) / 64,
				v = (y * Math.PI) / 64
			let h = noise * 0.22
			switch (surface) {
				case 'wood':
					h =
						noise * 0.06 +
						0.19 * Math.sin(18 * u + 1.7 * Math.sin(v) + Math.sin(3 * v + u))
					break
				case 'brick':
					h =
						noise * 0.09 -
						((x + 32 * (Math.floor(y / 32) % 2)) % 64 < 3 || y % 32 < 3 ? 0.42 : 0)
					break
				case 'tile':
					h = x % 32 < 2 || y % 32 < 2 ? -0.23 : 0
					break
				case 'plate':
					h =
						0.38 *
						Math.max(0, Math.cos(4 * (u + v)) + 0.28 * Math.cos(8 * (u - v)) - 0.7)
					break
			}
			height[y * size + x] = h
		}
	const at = (x: number, y: number) => height[(y & 127) * size + (x & 127)] ?? 0
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			const dx = at(x - 1, y) - at(x + 1, y),
				dy = at(x, y - 1) - at(x, y + 1)
			const scale = 127 / Math.hypot(dx, dy, 1)
			pixels.set(
				[
					Math.round(128 + dx * scale),
					Math.round(128 + dy * scale),
					Math.round(128 + scale),
					255,
				],
				4 * (y * size + x),
			)
		}
	const texture = new THREE.DataTexture(pixels, size, size)
	texture.wrapS = texture.wrapT = THREE.RepeatWrapping
	texture.generateMipmaps = true
	texture.minFilter = THREE.LinearMipmapLinearFilter
	texture.magFilter = THREE.LinearFilter
	texture.needsUpdate = true
	return texture
}

export function attachGhostSurface(material: THREE.MeshPhysicalMaterial, surface: GhostSurface) {
	const entry = maps.get(surface) ?? { texture: generateGhostNormals(surface), users: 0 }
	maps.set(surface, entry)
	entry.users++
	const release = () => {
		material.removeEventListener('dispose', release)
		if (--entry.users === 0) {
			maps.delete(surface)
			entry.texture.dispose()
		}
	}
	material.addEventListener('dispose', release)
	const compile = material.onBeforeCompile.bind(material)
	material.onBeforeCompile = (shader, renderer) => {
		compile(shader, renderer)
		shader.uniforms.surfaceNormals = { value: entry.texture }
		shader.uniforms.surfaceScale = {
			value: surface === 'grain' ? 1.5 : surface === 'plate' ? 1 : 0.25,
		}
		shader.vertexShader =
			'varying vec3 paintPosition; varying vec3 paintAxis;\n' +
			shader.vertexShader.replace(
				'#include <begin_vertex>',
				`#include <begin_vertex>
 paintPosition=position;
 paintAxis=normal;`,
			)
		shader.fragmentShader =
			`varying vec3 paintPosition; varying vec3 paintAxis;
 uniform sampler2D surfaceNormals;
 uniform float surfaceScale;
 vec2 paintSlope(vec2 coord){return texture2D(surfaceNormals,coord).rg*2.-vec2(256./255.);}
 ` +
			shader.fragmentShader.replace(
				'#include <normal_fragment_maps>',
				`#include <normal_fragment_maps>
 vec3 weights=pow(abs(paintAxis),vec3(4.));
 weights/=max(dot(weights,vec3(1.)),0.00001);
 vec3 p=paintPosition*surfaceScale;
 vec3 slope=weights.x*vec3(0.,paintSlope(p.yz))+weights.y*vec3(paintSlope(p.xz),0.).xzy+weights.z*vec3(paintSlope(p.xy),0.);
 // Transform object-space slopes into the view tangent plane with a dual basis.
 vec3 dxPaint=dFdx(-vViewPosition),dyPaint=dFdy(-vViewPosition);
 vec3 tangentX=cross(dyPaint,normal),tangentY=cross(normal,dxPaint);
 vec3 gradient=dot(slope,dFdx(paintPosition))*tangentX+dot(slope,dFdy(paintPosition))*tangentY;
 float area=dot(dxPaint,tangentX);
 normal=normalize(normal+sign(area)*gradient/max(abs(area),1e-12));`,
			)
	}
}
