import fixture from './fixture.json'
import { fixtureSchema } from './schema'

export const unsoapedSnapshot = fixtureSchema.parse(fixture)
