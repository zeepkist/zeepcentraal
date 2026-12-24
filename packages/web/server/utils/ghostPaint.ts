import type {
	GhostSurface,
	ProtectedMeshCorpusIndex,
	ProtectedMeshMaterial,
} from '../../shared/protectedMeshFormat'

// Representative sRGB swatches for texture-driven white tints, keyed by MaterialHolder ID.
// Patterned paints use a single blended colour. Leave intentional whites and authored tints alone.
const swatches = new Map<number, number>()
function palette(start: number, ...colors: number[]) {
	colors.forEach((color, index) => swatches.set(start + index, color))
}
palette(0, 0xdab997, 0x3f3f3f, 0x818181, 0x303134, 0x999a99, 0x595a5c, 0xff00ff)
palette(8, 0xa6a6a6, 0x999895, 0xcfb79a, 0x478737, 0x83bd43, 0xc54834, 0xe68632, 0xecc843, 0xf3aabe)
palette(17, 0x805035, 0xd6cfc1, 0x493426, 0xa58261, 0x817b74, 0xb8612b)
palette(34, 0xbababd, 0x85868a, 0xbababd, 0x85868a, 0xbababd, 0x85868a, 0xbababd, 0x85868a)
const flags = [0xa76c34, 0xadae78, 0xa69477, 0x926e96, 0xb69b87, 0xb6afd0] as const
palette(57, ...flags.slice(0, 5), flags[3], flags[5])
palette(68, 0xed811d)
palette(91, 0x75ab45)
for (const start of [108, 345]) palette(start, 0xe5f7ff, 0x9ee4fa, 0x318fc9, 0x17467d)
palette(
	122,
	0xb69e21,
	0xb59794,
	0x90b4e4,
	0x98aa88,
	0x909090,
	0xffbf91,
	0xc99ade,
	0xf79191,
	0xf69c24,
	0xc18c37,
	0xb6afd0,
)
const stripes = [0x909090, 0xb69e21, 0x90b4e4, 0x94ce99, 0xffbf91, 0xf8b995, 0xf79191]
for (const start of [215, 222]) palette(start, ...stripes)
for (const start of [229, 242]) palette(start, flags[0], ...stripes, ...flags.slice(1))
palette(341, 0xa9523d, 0x73362d, 0xcfad65, 0xc39167)
palette(349, 0xe5a589)
palette(361, 0xd4b550)
palette(366, 0xb6b5b1, 0xb6b5b1, 0x82817f, 0xc66b32, 0x315737, 0x7b4388, 0x3daca6)
palette(373, 0x867669, 0x838485, 0xc7a567, 0x638360, 0x586e89, 0x29292d, 0x29292d)
palette(
	394,
	0xa16a41,
	0x995938,
	0xad704a,
	0x985536,
	0xa46542,
	0x995c41,
	0xad6941,
	0x955736,
	0xa46947,
)
palette(
	403,
	0x29292c,
	0x53545a,
	0x97989a,
	0xe3e2dc,
	0x513726,
	0x725037,
	0x916344,
	0xb3855e,
	0x97362b,
	0xbd5141,
	0x395b88,
	0x89c5de,
	0x417953,
	0xa57728,
	0xc89932,
	0xedc857,
	0xd47893,
	0x754e8a,
)
// Approximate the textured FF wall from the matching ceiling and floor.
palette(493, 0xc6bc77)
palette(571, 0xffba56)
palette(575, 0x349aff, 0xff66b7, 0xad47ff, 0xff4242, 0xffee46)
for (let id = 609; id <= 626; id++) swatches.set(id, 0x676566)
palette(627, 0xe6e6e6)
for (const id of [643, 655, 669, 670, 685, 686, 701, 702]) swatches.set(id, 0x181818)
for (const id of [668, 683, 684, 699, 700, 715, 716]) swatches.set(id, 0xe6e6e6)

const families: Array<[GhostSurface, number, number]> = [
	['grain', 0, 5],
	['grain', 7, 10],
	['grain', 11, 16],
	['wood', 17, 22],
	['plate', 64, 71],
	['grain', 88, 91],
	['grain', 107, 107],
	['grain', 120, 121],
	['grain', 133, 133],
	['grain', 136, 147],
	['wood', 148, 155],
	['grain', 156, 180],
	['plate', 202, 214],
	['plate', 257, 257],
	['plate', 268, 268],
	['brick', 341, 344],
	['grain', 358, 365],
	['brick', 366, 382],
	['grain', 384, 389],
	['brick', 394, 420],
	['wood', 427, 490],
	['grain', 496, 518],
	['wood', 535, 537],
	['grain', 564, 568],
	['brick', 609, 626],
	['tile', 627, 716],
]

export function resolveGhostPaint(
	id: number,
	source: ProtectedMeshMaterial,
): ProtectedMeshMaterial {
	const tint = swatches.get(id)
	const surface = families.find(([, first, last]) => id >= first && id <= last)?.[0]
	const result = { ...source }
	if (surface) result.surface = surface
	if (tint !== undefined && source.color.every((channel) => channel === 1))
		result.color = [(tint >> 16) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255]
	return result
}

export function applyGhostPaints(index: ProtectedMeshCorpusIndex) {
	for (const [id, guid] of Object.entries(index.paintMaterials)) {
		const source = index.materials[guid]
		if (source) index.materials[guid] = resolveGhostPaint(Number(id), source)
	}
}
