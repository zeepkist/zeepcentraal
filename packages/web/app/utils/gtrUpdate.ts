import lt from 'semver/functions/lt'
import valid from 'semver/functions/valid'

export function gtrUpdate(
	version: string | undefined,
	versions: { minimum: string | null; latest: string | null } | undefined,
) {
	const current = valid(version)
	const minimum = valid(versions?.minimum)
	const latest = valid(versions?.latest)
	if (!current || !minimum || !latest) return null
	if (lt(current, minimum))
		return { severity: 'error', version: current, minimum, latest } as const
	if (lt(current, latest)) {
		return { severity: 'info', version: current, minimum, latest } as const
	}
	return null
}
