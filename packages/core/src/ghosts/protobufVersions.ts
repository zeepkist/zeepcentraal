import { detectGhostCapabilities } from './capabilities'
import type { DecodedProtobufGhost } from './protobuf'
import { readDeviceType, readProtobufFrames, readProtobufMetadata } from './protobuf'
import type { ParsedGhost } from './types'
import { readRunEvidence } from './v8Evidence'

export function parseDecodedV5(decoded: DecodedProtobufGhost): ParsedGhost {
	if (decoded.version !== 5) {
		throw new Error(`Invalid V5 ghost version ${decoded.version}`)
	}
	return parseDecodedProtobufGhost(decoded, 5)
}

export function parseDecodedV6(decoded: DecodedProtobufGhost): ParsedGhost {
	if (decoded.version !== 6) {
		throw new Error(`Invalid V6 ghost version ${decoded.version}`)
	}
	return parseDecodedProtobufGhost(decoded, 6)
}

export function parseDecodedV7(decoded: DecodedProtobufGhost): ParsedGhost {
	if (decoded.version !== 7) {
		throw new Error(`Invalid V7 ghost version ${decoded.version}`)
	}
	return parseDecodedProtobufGhost(decoded, 7)
}

function parseDecodedProtobufGhost(
	decoded: DecodedProtobufGhost,
	version: 5 | 6 | 7 | 8 | 9,
): ParsedGhost {
	const frames = readProtobufFrames(decoded)
	return {
		version,
		...(version >= 8 ? { evidence: readRunEvidence(decoded) } : {}),
		metadata: readProtobufMetadata(decoded),
		capabilities: detectGhostCapabilities(frames, version),
		frames,
	}
}

export function parseDecodedV9(decoded: DecodedProtobufGhost): ParsedGhost {
	if (decoded.version !== 9) throw new Error('Invalid V9 ghost version')
	return {
		...parseDecodedProtobufGhost(decoded, 9),
		deviceType: readDeviceType(decoded),
	}
}

export function parseDecodedV8(decoded: DecodedProtobufGhost): ParsedGhost {
	if (decoded.version !== 8) throw new Error(`Invalid V8 ghost version ${decoded.version}`)
	return parseDecodedProtobufGhost(decoded, 8)
}
