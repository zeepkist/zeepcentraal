import fixture from './fixture.json'
import { fixtureSchema } from './schema'

export const unsoapedFixture = fixtureSchema.parse(fixture)
