export function useGhostGeometryAccess() {
	const session = useSessionStore()
	const localDevelopment = import.meta.dev && useRequestURL().hostname === 'localhost'
	return computed(() => localDevelopment || session.user !== null)
}
