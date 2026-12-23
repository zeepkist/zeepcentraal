import { startNodeTelemetryFromEnvironment, stopNodeTelemetry } from '@zeepkist/telemetry'

import { shouldExportWebLog } from './telemetryPolicy'

startNodeTelemetryFromEnvironment('web', {
	autoInstrumentations: [],
	shouldExportLog: shouldExportWebLog,
})
process.once('beforeExit', () => void stopNodeTelemetry())
try {
	// Nitro writes this module beside the bundled bootstrap.
	await import('./index.mjs')
} catch (error) {
	await stopNodeTelemetry()
	throw error
}
