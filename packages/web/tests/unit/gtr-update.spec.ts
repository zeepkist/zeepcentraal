import { expect, it } from 'vitest'

import { gtrUpdate } from '../../app/utils/gtrUpdate'

const versions = { minimum: '2.9.0', latest: '2.10.0' }

it('uses SemVer and keeps unsupported releases visible as errors', () => {
	expect(gtrUpdate('2.9.0-rc.1', versions)?.severity).toBe('error')
	expect(gtrUpdate('2.9.0', versions)?.severity).toBe('info')
	expect(gtrUpdate('2.10.0+build', versions)).toBeNull()
	expect(gtrUpdate('3.0.0', versions)).toBeNull()
})

it('hides notices without valid record and release data', () => {
	expect(gtrUpdate(undefined, versions)).toBeNull()
	expect(gtrUpdate('unknown', versions)).toBeNull()
	expect(gtrUpdate('2.0.0', undefined)).toBeNull()
	expect(gtrUpdate('2.0.0', { ...versions, latest: null })).toBeNull()
	expect(gtrUpdate('2.0.0', { ...versions, minimum: 'bad' })).toBeNull()
})
