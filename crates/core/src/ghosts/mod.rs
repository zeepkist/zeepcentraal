mod decode;
mod driving;
mod proto;
mod statistics;
mod types;

pub const MAX_GHOST_COMPRESSED_BYTES: usize = 24 * 1024 * 1024;
pub const MAX_GHOST_DECOMPRESSED_BYTES: usize = 64 * 1024 * 1024;
pub const MAX_GHOST_FRAMES: usize = 120_000;

pub use decode::{GhostError, parse_ghost, redact_ghost};
pub use driving::record_statistics;
pub use statistics::calculate_ghost_statistics;
pub use types::{
    GhostCapabilities, GhostCosmetics, GhostFrame, GhostMetadata, GhostStatistics, InputDevice,
    InputFlags, MaterialPhysicsState, ParsedGhost, Quaternion, SoapboxFlags, Surface,
    V6SurfaceState, Vector2, Vector3, WheelFlags,
};

pub fn parse_ghost_statistics(input: &[u8]) -> Result<GhostStatistics, GhostError> {
    let ghost = parse_ghost(input)?;
    Ok(record_statistics(&ghost))
}

#[cfg(test)]
mod tests {
    use std::io::Write;

    use flate2::{Compression, write::GzEncoder};
    use prost::Message;

    use super::*;

    fn protobuf_surface_ghost(version: i32, surface_state: i32) -> Vec<u8> {
        let ghost = proto::Ghost {
            version,
            evidence_json: r#"{"runUuid":"test-run","levelUid":"test-level","submissionLevel":"","canonicalHash":"","initialTime":0,"physicsInterval":0.02,"samples":[],"events":[]}"#.to_owned(),
            initial_frame: Some(proto::InitialFrame {
                position: Some(proto::Vector3::default()),
                surface_state,
                grounded_wheel_state: WheelFlags::all().bits(),
                ..Default::default()
            }),
            delta_frames: vec![proto::DeltaFrame {
                time: 1.0,
                position: Some(proto::Vector3Int { x: 100_000, y: 0, z: 0 }),
                ..Default::default()
            }],
            ..Default::default()
        };
        let mut compressed = Vec::new();
        lzma_rs::lzma_compress(
            &mut std::io::Cursor::new(ghost.encode_to_vec()),
            &mut compressed,
        )
        .expect("compress protobuf ghost");
        compressed
    }

    #[test]
    fn device_masks_validate_wire_bits_and_serialize_as_database_integers() {
        let mixed = InputDevice::KEYBOARD | InputDevice::CONTROLLER;
        assert_eq!(InputDevice::from_bits(-1), None);
        assert_eq!(InputDevice::from_bits(InputDevice::all().bits() + 1), None);
        assert_eq!(
            InputDevice::all().iter().collect::<Vec<_>>(),
            InputDevice::DEVICES
        );
        for device_type in [
            None,
            Some(InputDevice::empty()),
            Some(mixed),
            Some(InputDevice::all()),
        ] {
            let stats = GhostStatistics {
                device_type,
                ..Default::default()
            };
            let json = serde_json::to_value(stats).unwrap();
            assert_eq!(
                json["device_type"],
                serde_json::json!(device_type.map(|mask| mask.bits()))
            );
        }
    }

    #[test]
    fn v9_frame_devices_include_held_controls_and_clear_on_release() {
        let fixture: serde_json::Value = serde_json::from_str(include_str!(
            "../../../../test/fixtures/ghost-v9-device.json"
        ))
        .unwrap();
        let bytes = hex::decode(fixture["lzmaHex"].as_str().unwrap()).unwrap();
        let parsed = parse_ghost(&bytes).unwrap();
        assert_eq!(parsed.frames[0].device_type, Some(InputDevice::KEYBOARD));
        assert_eq!(parsed.frames[1].device_type, Some(InputDevice::CONTROLLER));
        assert_eq!(
            record_statistics(&parsed).device_type,
            Some(InputDevice::KEYBOARD | InputDevice::CONTROLLER)
        );

        let raw = hex::decode(fixture["protobufHex"].as_str().unwrap()).unwrap();
        let mut ghost = proto::Ghost::decode(raw.as_slice()).unwrap();
        ghost.initial_frame.as_mut().unwrap().device_type = None;
        let mixed = InputDevice::KEYBOARD | InputDevice::CONTROLLER;
        ghost.delta_frames = [
            Some(InputDevice::KEYBOARD.bits()),
            Some(InputDevice::KEYBOARD.bits()),
            Some(mixed.bits()),
            Some(InputDevice::KEYBOARD.bits()),
            None,
            Some(InputDevice::all().bits() + 1),
        ]
        .into_iter()
        .enumerate()
        .map(|(i, device_type)| proto::DeltaFrame {
            time: (i + 2) as f32,
            position: Some(proto::Vector3Int::default()),
            device_type,
            ..Default::default()
        })
        .collect();
        let mut bytes = Vec::new();
        lzma_rs::lzma_compress(&mut std::io::Cursor::new(ghost.encode_to_vec()), &mut bytes)
            .unwrap();
        let parsed = parse_ghost(&bytes).unwrap();
        assert_eq!(
            parsed
                .frames
                .iter()
                .map(|f| f.device_type)
                .collect::<Vec<_>>(),
            [
                None,
                Some(InputDevice::KEYBOARD),
                Some(InputDevice::KEYBOARD),
                Some(mixed),
                Some(InputDevice::KEYBOARD),
                None,
                None
            ]
        );
        assert_eq!(record_statistics(&parsed).device_type, Some(mixed));
    }

    #[test]
    fn redaction_preserves_frames_and_unknown_wire_fields() {
        for version in 5..=9 {
            let original = protobuf_surface_ghost(version, 0);
            let mut bytes = Vec::new();
            lzma_rs::lzma_decompress(&mut std::io::Cursor::new(&original), &mut bytes).unwrap();
            bytes.extend_from_slice(&[16, 42, 0x32, 3, 65, 66, 67, 0x32, 0, 0x78, 7]);
            let mut input = Vec::new();
            lzma_rs::lzma_compress(&mut std::io::Cursor::new(bytes), &mut input).unwrap();
            let (parsed, output) = redact_ghost(&input).unwrap();
            let output = output.unwrap();
            assert_eq!(parsed.metadata.steam_id.as_deref(), Some("42"));
            assert_eq!(parsed, parse_ghost(&output).unwrap());
            assert!(redact_ghost(&output).unwrap().1.is_none());
            let mut raw = Vec::new();
            lzma_rs::lzma_decompress(&mut std::io::Cursor::new(output), &mut raw).unwrap();
            assert!(raw.ends_with(&[16, 42, 0x32, 0, 0x32, 0, 0x78, 7]));
        }
        assert!(redact_ghost(&[1, 2, 3]).is_err());
    }

    #[test]
    fn distinguishes_surface_support_from_detected_samples() {
        for version in [5, 6, 7, 8] {
            let payload = protobuf_surface_ghost(version, 0);
            let ghost = parse_ghost(&payload).expect("surface ghost");
            let statistics = parse_ghost_statistics(&payload).expect("surface statistics");
            assert_eq!(ghost.capabilities.surfaces, version >= 6);
            assert_eq!(statistics.has_surface_data, version >= 6);
            if version >= 7 {
                assert!(ghost.frames.iter().all(|frame| frame.surfaces.is_empty()));
                assert_eq!(statistics.distance_on_tarmac, Some(0.0));
                assert_eq!(statistics.time_on_tarmac, Some(0.0));
                assert_eq!(statistics.distance_on_unknown, Some(1.0));
                assert_eq!(statistics.time_on_unknown, Some(1.0));
            } else if version == 5 {
                assert_eq!(statistics.distance_on_tarmac, None);
                assert_eq!(statistics.time_on_tarmac, None);
            }
        }
    }

    #[test]
    fn historical_flags_retain_unknown_wheel_bits_and_ignore_unknown_controls() {
        let unknown = 1 << 20;
        let initial = proto::InitialFrame {
            position: Some(proto::Vector3::default()),
            input_flags: unknown | (InputFlags::ARMS_UP | InputFlags::HORN).bits(),
            soapbox_flags: unknown | (SoapboxFlags::SOAP | SoapboxFlags::PARAGLIDER).bits(),
            grounded_wheel_state: unknown | WheelFlags::FRONT_LEFT.bits(),
            slipping_wheel_state: unknown,
            surface_state: unknown,
            ..Default::default()
        };
        for version in [5, 6, 7] {
            let ghost = proto::Ghost {
                version,
                initial_frame: Some(initial.clone()),
                delta_frames: vec![proto::DeltaFrame {
                    time: 1.0,
                    position: Some(proto::Vector3Int::default()),
                    ..Default::default()
                }],
                ..Default::default()
            };
            let mut bytes = Vec::new();
            lzma_rs::lzma_compress(&mut std::io::Cursor::new(ghost.encode_to_vec()), &mut bytes)
                .unwrap();
            let parsed = parse_ghost(&bytes).unwrap();
            let frame = &parsed.frames[0];
            assert_eq!(
                (frame.arms_up, frame.braking, frame.horn),
                (Some(true), Some(false), Some(true))
            );
            assert_eq!(
                (frame.soap, frame.offroad, frame.paraglider),
                (Some(true), Some(false), Some(true))
            );
            let stats = record_statistics(&parsed);
            assert_eq!(stats.time_slipping, (version >= 6).then_some(1.0));
            assert_eq!(stats.time_on_2_wheels, (version >= 6).then_some(1.0));
            assert_eq!(stats.time_on_unknown, (version >= 7).then_some(1.0));
            if version == 6 {
                assert_eq!(frame.surfaces, [Surface::Tarmac]);
            } else {
                assert!(frame.surfaces.is_empty());
            }
        }
    }

    #[test]
    fn v6_groups_overlapping_materials_once() {
        use V6SurfaceState as V6;
        let flags = V6::WOOD | V6::METAL | V6::SAND | V6::SNOW | V6::FLESH | V6::MUD;
        let ghost = parse_ghost(&protobuf_surface_ghost(6, flags.bits())).unwrap();
        assert_eq!(
            ghost.frames[0].surfaces,
            [Surface::Tarmac, Surface::Sand, Surface::Mud]
        );
    }

    #[test]
    fn preserves_version_specific_surface_bits_and_statistics() {
        for version in [6, 7, 8, 9] {
            let payload = protobuf_surface_ghost(version, V6SurfaceState::ICE.bits());
            let ghost = parse_ghost(&payload).expect("surface ghost");
            let statistics = parse_ghost_statistics(&payload).expect("surface statistics");
            if version == 6 {
                assert_eq!(ghost.frames[0].surfaces, vec![Surface::Ice1]);
                assert_eq!(statistics.distance_on_ice1, Some(1.0));
                assert_eq!(statistics.time_on_ice1, Some(1.0));
            } else {
                assert_eq!(ghost.frames[0].surfaces, vec![Surface::Wood]);
                assert_eq!(statistics.distance_on_wood, Some(1.0));
                assert_eq!(statistics.time_on_wood, Some(1.0));
            }
        }
    }

    #[test]
    fn unknown_surfaces_measure_only_grounded_unclassified_segments() {
        for version in [7, 8] {
            let frames: Vec<_> = (0..5)
                .map(|index| GhostFrame {
                    time: f64::from(index),
                    position: Vector3 {
                        x: f64::from(index) * 10.0,
                        ..Default::default()
                    },
                    grounded_wheel_state: Some(if index == 2 {
                        WheelFlags::empty()
                    } else {
                        WheelFlags::all()
                    }),
                    surfaces: if index == 1 {
                        vec![Surface::Wood, Surface::Mud]
                    } else {
                        vec![]
                    },
                    ..Default::default()
                })
                .collect();
            let statistics = calculate_ghost_statistics(&frames, version);
            assert_eq!(statistics.distance_on_unknown, Some(20.0));
            assert_eq!(statistics.time_on_unknown, Some(2.0));
            assert_eq!(statistics.distance_on_wood, Some(5.0));
            assert_eq!(statistics.distance_on_mud, Some(5.0));
            assert_eq!(statistics.time_on_wood, Some(0.5));
            assert_eq!(statistics.distance_on_ground, Some(30.0));

            let mut invalid = frames[..2].to_vec();
            invalid[1].position.x = 1000.0;
            let statistics = calculate_ghost_statistics(&invalid, version);
            assert_eq!(statistics.distance_on_unknown, Some(0.0));
            assert_eq!(statistics.time_on_unknown, Some(1.0));
        }
    }

    #[test]
    fn unknown_surfaces_preserve_unsupported_and_empty_telemetry() {
        for version in [5, 6, 7, 8] {
            let frame = GhostFrame {
                grounded_wheel_state: Some(WheelFlags::empty()),
                ..Default::default()
            };
            let statistics = calculate_ghost_statistics(&[frame], version);
            assert_eq!(
                statistics.distance_on_unknown,
                (version >= 7).then_some(0.0)
            );
            assert_eq!(statistics.time_on_unknown, (version >= 7).then_some(0.0));
            let statistics = calculate_ghost_statistics(&[GhostFrame::default()], version);
            assert_eq!(statistics.distance_on_unknown, None);
            assert_eq!(
                calculate_ghost_statistics(&[], version).time_on_unknown,
                None
            );
        }
    }

    fn v1_payload() -> Vec<u8> {
        let mut bytes = Vec::new();
        bytes.extend(1_i32.to_le_bytes());
        bytes.extend(2_i32.to_le_bytes());
        for value in [0.0_f32, 0.0, 0.0, 0.0, 0.0, 90.0, 0.0] {
            bytes.extend(value.to_le_bytes());
        }
        for value in [1.0_f32, 10.0, 0.0, 0.0, 0.0, 90.0, 0.0] {
            bytes.extend(value.to_le_bytes());
        }
        bytes
    }

    #[test]
    fn parses_raw_and_gzip_legacy_ghosts() {
        let payload = v1_payload();
        let raw = parse_ghost(&payload).expect("raw V1 ghost");
        let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(&payload).expect("gzip write");
        let gzip = parse_ghost(&encoder.finish().expect("gzip finish")).expect("gzip V1 ghost");

        assert_eq!(raw, gzip);
        assert_eq!(raw.version, 1);
        assert_eq!(raw.frames.len(), 2);
        assert!(
            (raw.frames[0].orientation.expect("orientation").y - std::f64::consts::FRAC_1_SQRT_2)
                .abs()
                < 1e-6
        );
        let statistics = calculate_ghost_statistics(&raw.frames, raw.version);
        assert_eq!(statistics.frame_count, Some(2));
        assert_eq!(statistics.distance, Some(10.0));
        assert_eq!(statistics.average_speed, Some(36.0));
    }

    #[test]
    fn decodes_napi_lzma_protobuf_stream() {
        // @napi-rs/lzma 1.5.1 compressSync for protobuf bytes 08 07 22 02 0a 00.
        let payload = hex_bytes("5d00008000ffffffffffffffff000401ec5e4637f346e9fffffde4d000");
        let ghost = parse_ghost(&payload).expect("NAPI LZMA V7 ghost");

        assert_eq!(ghost.version, 7);
        assert_eq!(ghost.frames.len(), 1);
        assert_eq!(ghost.frames[0].position, Vector3::default());
        assert_eq!(ghost.metadata.steam_id.as_deref(), Some("0"));
    }

    #[test]
    fn rejects_frame_and_compressed_size_limits() {
        let oversized = vec![0; MAX_GHOST_COMPRESSED_BYTES + 1];
        assert!(matches!(
            parse_ghost(&oversized),
            Err(GhostError::Limit {
                kind: "compressed bytes",
                ..
            })
        ));

        let mut payload = vec![];
        payload.extend(1_i32.to_le_bytes());
        payload.extend(((MAX_GHOST_FRAMES + 1) as i32).to_le_bytes());
        assert!(matches!(
            parse_ghost(&payload),
            Err(GhostError::Limit { kind: "frames", .. })
        ));
    }

    fn hex_bytes(value: &str) -> Vec<u8> {
        value
            .as_bytes()
            .as_chunks::<2>()
            .0
            .iter()
            .map(|pair| {
                u8::from_str_radix(std::str::from_utf8(pair).expect("hex pair"), 16)
                    .expect("hex byte")
            })
            .collect()
    }
}
