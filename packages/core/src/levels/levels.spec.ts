import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
	calculateLegacyZeepSdkJsonXxHash,
	parseCsvLevel,
	parseJsonLevel,
	parseJsonLevelV2,
	parseLevel,
	parseLevelV2,
} from '.'

const csv = [
	'LevelEditor2,Author,uid-1',
	'0,0,0,0,0,0,0,0',
	'12.5,20,25,30,1,-1',
	'22,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0',
	'2,1,2,3,4,5,6,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0',
].join('\n')

describe('legacy level parsing', () => {
	test('preserves environments and saved options without changing block hashes', () => {
		const source = {
			enviro: { skybox: 1 },
			blox: [{ i: 2265, d: { f: { cl3: 0.125 }, n: { cl4: 1 } } }],
		}
		const before = parseJsonLevelV2(JSON.stringify(source))
		const environment = {
			skybox: 2,
			skyboxOverride: { sun: { i: 0.5 }, fog: { _fg: true, dn: 0.001 } },
		}
		const after = parseJsonLevelV2(JSON.stringify({ ...source, enviro: environment }))
		expect(after.environment).toEqual(environment)
		expect(after.blocks).toEqual(before.blocks)
		expect(after.hash).toBe(before.hash)
		expect(parseCsvLevel(csv).environment).toEqual({ skybox: 1, groundMat: -1 })
	})
	test('parses CSV metadata and adventure UID hash', () => {
		const parsed = parseCsvLevel(csv, true, 76561198000000000n)
		expect(parsed.hash).toBe('uid-1')
		expect(parsed.authorId).toBe(76561198000000000n)
		expect(parsed.amountCheckpoints).toBe(1)
		expect(parsed.amountFinishes).toBe(1)
		expect(parsed.amountBlocks).toBe(2)
		expect(parsed.typeGround).toBe(-1)
		expect(parsed.typeSkybox).toBe(1)
	})

	test('parses JSON metadata and preserves blocks', () => {
		const blocks = [
			{ i: 1609, u: 'a', p: {}, r: {}, s: {}, d: { n: { ch5: 1 } } },
			{ i: 1616, u: 'b', p: {}, r: {}, s: {} },
		]
		const parsed = parseJsonLevel(
			JSON.stringify({
				level: { UID: 'uid-json', zeepHash: 'legacy-json-hash' },
				author: { name: 'Author', StmID: '76561198000000000' },
				medals: { author: 10, gold: 11, silver: 12, bronze: 13 },
				enviro: { skybox: 2, groundMat: -1 },
				blox: blocks,
			}),
		)
		expect(parsed.hash).toBe('legacy-json-hash')
		expect(parsed.authorId).toBe(76561198000000000n)
		expect(parsed.amountCheckpoints).toBe(1)
		expect(parsed.amountFinishes).toBe(1)
		expect(parsed.blocks).toEqual(blocks)
	})

	test('parses JSON with UTF-8 BOM', () => {
		const parsed = parseLevel(
			`\uFEFF${JSON.stringify({
				level: { UID: 'uid-bom', zeepHash: 'hash-bom' },
				author: { name: 'Author', StmID: '1' },
				medals: { author: 1, gold: 2, silver: 3, bronze: 4 },
				enviro: { skybox: 1, groundMat: -1 },
				blox: [],
			})}`,
		)
		expect(parsed.hash).toBe('hash-bom')
	})

	test('normalizes invalid validation medal times to zero', () => {
		const parsedCsv = parseCsvLevel(
			['LevelEditor2,Author,uid-1', '0,0,0,0,0,0,0,0', 'NaN,Infinity,NaN,Infinity,1,-1'].join(
				'\n',
			),
		)

		expect(parsedCsv.validationTimeAuthor).toBe(0)
		expect(parsedCsv.validationTimeGold).toBe(0)
		expect(parsedCsv.validationTimeSilver).toBe(0)
		expect(parsedCsv.validationTimeBronze).toBe(0)

		const parsedJson = parseJsonLevel(
			JSON.stringify({
				level: { UID: 'uid-json', zeepHash: 'legacy-json-hash' },
				author: { name: 'Author', StmID: '76561198000000000' },
				medals: { author: 'NaN', gold: 'Infinity', silver: null, bronze: undefined },
				enviro: { skybox: 2, groundMat: -1 },
				blox: [],
			}),
		)

		expect(parsedJson.validationTimeAuthor).toBe(0)
		expect(parsedJson.validationTimeGold).toBe(0)
		expect(parsedJson.validationTimeSilver).toBe(0)
		expect(parsedJson.validationTimeBronze).toBe(0)
	})

	test('allows CSV blocks with invalid column counts', () => {
		const parsedShort = parseCsvLevel(`${csv}\n1,2,3`)
		expect(parsedShort.amountBlocks).toBe(3)
		expect(parsedShort.blocks.at(-1)).toMatchObject({
			Id: 1,
			Position: { X: 2, Y: 3, Z: 0 },
		})

		const parsedLong = parseCsvLevel(
			`${csv}\n${Array.from({ length: 40 }, (_, index) => index).join(',')}`,
		)
		expect(parsedLong.amountBlocks).toBe(3)
		expect(
			(parsedLong.blocks.at(-1) as { Options: number[] } | undefined)?.Options,
		).toHaveLength(13)
	})

	test('hashes CSV NaN block ids as zero', () => {
		const zeroBlock =
			'0,1,2,3,4,5,6,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0'
		const nanBlock = zeroBlock.replace('0,1,2', 'NaN,1,2')
		const zeroContent = [
			'LevelEditor2,Author,uid-zero',
			'0,0,0,0,0,0,0,0',
			'1,2,3,4,1,-1',
			zeroBlock,
		].join('\n')
		const nanContent = zeroContent.replace(zeroBlock, nanBlock)

		expect(parseCsvLevel(nanContent).blocks.at(-1)).toMatchObject({ Id: 0 })
		expect(parseLevelV2(nanContent).zeepHash).toBe(parseLevelV2(zeroContent).zeepHash)
		expect(parseLevelV2(nanContent).hash).toBe(parseLevelV2(zeroContent).hash)
	})

	test('retains extra CSV columns in metadata and canonical hash', () => {
		const block = csv.split('\n')[3] ?? ''
		const longBlock = `${block},1,2,3,4,5,6`
		const trimmedContent = [
			'LevelEditor2,Author,uid-trimmed',
			'0,0,0,0,0,0,0,0',
			'1,2,3,4,1,-1',
			block,
		].join('\n')
		const longContent = trimmedContent.replace(block, longBlock)

		expect(
			(parseCsvLevel(longContent).blocks.at(-1) as { Options: number[] }).Options,
		).toHaveLength(17)
		expect(parseLevelV2(longContent).zeepHash).not.toBe(parseLevelV2(trimmedContent).zeepHash)
		expect(parseLevelV2(longContent).hash).not.toBe(parseLevelV2(trimmedContent).hash)
	})

	test('uses third CSV metadata column as UID when username contains comma', () => {
		const content = csv.replace(
			'LevelEditor2,Author,uid-1',
			'LevelEditor2,Test, Level,discarded',
		)
		const parsed = parseCsvLevel(content)

		expect(parsed.fileAuthor).toBe('Test')
		expect(parsed.uid).toBe(' Level')
	})

	test('keeps block-shaped validation row as first block with zero validation defaults', () => {
		const block = csv.split('\n')[3] ?? ''
		const content = ['LevelEditor2,Author,uid-block-validation', '0,0,0,0,0,0,0,0', block].join(
			'\n',
		)
		const parsed = parseLevelV2(content)

		expect(parsed.validationTimeAuthor).toBe(0)
		expect(parsed.validationTimeGold).toBe(0)
		expect(parsed.validationTimeSilver).toBe(0)
		expect(parsed.validationTimeBronze).toBe(0)
		expect(parsed.amountBlocks).toBe(1)
		expect(parsed.blocks.at(0)).toMatchObject({ Id: 22 })
	})

	test('pads short CSV validation rows with zero', () => {
		const content = csv.replace('12.5,20,25,30,1,-1', '12.5,20,25,30,1')
		const parsed = parseLevelV2(content)

		expect(parsed.validationTimeAuthor).toBe(12.5)
		expect(parsed.validationTimeGold).toBe(20)
		expect(parsed.validationTimeSilver).toBe(25)
		expect(parsed.validationTimeBronze).toBe(30)
		expect(parsed.typeSkybox).toBe(1)
		expect(parsed.typeGround).toBe(0)
	})

	test('does not let invalid CSV medal metadata affect XXH128', () => {
		const invalidMedals = csv.replace('12.5,20,25,30,1,-1', 'NaN,Infinity,bad,,1,-1')

		const parsedValid = parseLevelV2(csv)
		const parsedInvalid = parseLevelV2(invalidMedals)

		expect(parsedInvalid.hash).toBe(parsedValid.hash)
		expect(parsedInvalid.validationTimeAuthor).toBe(0)
		expect(parsedInvalid.validationTimeGold).toBe(0)
		expect(parsedInvalid.validationTimeSilver).toBe(0)
		expect(parsedInvalid.validationTimeBronze).toBe(0)
	})

	test('formats CSV option floats like ZeepSDK before hashing', () => {
		const content = [
			'LevelEditor2,Author,uid',
			'0,0,0,0,0,0,0,0',
			'1,2,3,4,1,-1',
			'1,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.699999988079071,0,0,0,0,0,0,0,0,0,0',
		].join('\n')

		const parsed = parseLevelV2(content)

		expect(parsed.hash).toBe('B1CD7B68563FF7C438C1F941D5A3DEC8')
		expect(parsed.zeepHash).toBe('24A50694B73CB0764CBC1AAD15EF67F72507DD44')
	})

	test('normalizes bare JSON NaN medal times to zero', () => {
		const content =
			'{"level":{"UID":"uid-json","zeepHash":"legacy-json-hash"},"author":{"name":"Author","StmID":1},"medals":{"author":NaN,"gold":Infinity,"silver":-Infinity,"bronze":10},"enviro":{"skybox":1,"groundMat":-1},"blox":[]}'
		const parsed = parseJsonLevelV2(content)

		expect(parsed.validationTimeAuthor).toBe(0)
		expect(parsed.validationTimeGold).toBe(0)
		expect(parsed.validationTimeSilver).toBe(0)
		expect(parsed.validationTimeBronze).toBe(10)
	})

	test('matches ZeepSDK legacy hash vectors', () => {
		const fixtureDirectory = join(import.meta.dir, '../../testdata/legacy-hash')
		const vectors = readFileSync(join(fixtureDirectory, 'vectors.csv'), 'utf8')
			.trim()
			.split(/\r?\n/)
			.slice(1)

		for (const vector of vectors) {
			const [
				fileName = 'Missing File Name',
				format,
				expectedZeepHash,
				expectedSha256,
				expectedXxh128,
			] = vector.split(',')
			const bytes = readFileSync(join(fixtureDirectory, fileName))
			const actualSha256 = new Bun.CryptoHasher('sha256')
				.update(bytes)
				.digest('hex')
				.toUpperCase()
			if (!fileName || !format || !expectedZeepHash || !expectedSha256 || !expectedXxh128) {
				throw new Error(`Invalid compatibility vector: ${vector} (SHA256: ${actualSha256})`)
			}
			expect(actualSha256).toBe(expectedSha256)
			const parsed = parseLevelV2(bytes.toString('utf8'))
			expect(parsed.format === 0 ? 'csv' : 'json').toBe(format)
			expect(parsed.zeepHash).toBe(expectedZeepHash)
			expect(parsed.hash).toBe(expectedXxh128)
		}
	})

	test('reproduces legacy ZeepSDK exponent hash bug for migration', () => {
		const content = readFileSync(
			join(import.meta.dir, '../../testdata/legacy-hash/skull-island.zeeplevel'),
			'utf8',
		)

		expect(calculateLegacyZeepSdkJsonXxHash(content)).toBe('B2C01DACE81A0B68D348BBDEBB43E28F')
	})

	test('treats JSON zeepHash as untrusted for XXH128', () => {
		const content = JSON.stringify({
			level: { UID: 'uid-json', zeepHash: 'legacy-json-hash' },
			author: { name: 'Author', StmID: '76561198000000000' },
			medals: { author: 10, gold: 11, silver: 12, bronze: 13 },
			enviro: { skybox: 2, groundMat: -1 },
			blox: [{ z: 1, i: 1609, d: { n: { ch5: 1 } } }],
		})
		const changedZeepHash = content.replace('legacy-json-hash', 'edited-json-hash')
		const changedBlock = content.replace('"z":1', '"z":2')

		expect(parseJsonLevelV2(changedZeepHash).hash).toBe(parseJsonLevelV2(content).hash)
		expect(parseJsonLevelV2(changedBlock).hash).not.toBe(parseJsonLevelV2(content).hash)
	})

	test('normalizes JSON object key order for XXH128', () => {
		const base = {
			level: { UID: 'uid-json', zeepHash: 'legacy-json-hash' },
			author: { name: 'Author', StmID: '76561198000000000' },
			medals: { author: 10, gold: 11, silver: 12, bronze: 13 },
			enviro: { skybox: 2, groundMat: -1 },
			blox: [{ z: 1, i: 1609, d: { n: { ch5: 1 } } }],
		}
		const reordered = {
			...base,
			blox: [{ d: { n: { ch5: 1 } }, i: 1609, z: 1 }],
		}

		expect(parseJsonLevelV2(JSON.stringify(reordered)).hash).toBe(
			parseJsonLevelV2(JSON.stringify(base)).hash,
		)
	})

	test('ignores JSON present blocks for XXH128', () => {
		const base = {
			level: { UID: 'uid-json', zeepHash: 'legacy-json-hash' },
			author: { name: 'Author', StmID: '76561198000000000' },
			medals: { author: 10, gold: 11, silver: 12, bronze: 13 },
			enviro: { skybox: 2, groundMat: -1 },
			blox: [{ z: 1, i: 1609, d: { n: { ch5: 1 } } }],
		}
		const withPresentBlock = {
			...base,
			blox: [...base.blox, { i: 2264, u: 'present', z: 999 }],
		}

		expect(parseJsonLevelV2(JSON.stringify(withPresentBlock)).hash).toBe(
			parseJsonLevelV2(JSON.stringify(base)).hash,
		)
	})
})

test('linked checkpoint metadata counts connected groups', () => {
	const link = (target: string) => JSON.stringify({ t: target, c: 0, a: false })
	const blocks = [
		{ i: 22, u: 'a', d: { n: { id0: 1 }, t: { 'id0-0': link('b') } } },
		{ i: 22, u: 'b' },
		{
			i: 1607,
			u: 'bridge',
			d: { n: { id0: 2, ch5: 0 }, t: { 'id0-0': link('c'), 'id0-1': link('d') } },
		},
		{ i: 22, u: 'c' },
		{ i: 22, u: 'd' },
	]
	expect(
		parseJsonLevel(JSON.stringify({ level: { UID: 'fixture' }, blox: blocks }))
			.amountCheckpoints,
	).toBe(2)
})
