import { z } from 'zod'

import { fixtureSchema } from '../shared/unsoaped/schema'

await Bun.write(
	new URL('../shared/unsoaped/fixture.schema.json', import.meta.url),
	`${JSON.stringify(z.toJSONSchema(fixtureSchema), null, '\t')}\n`,
)
