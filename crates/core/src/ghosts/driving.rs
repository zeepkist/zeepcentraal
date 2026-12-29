use super::{GhostFrame, GhostStatistics, ParsedGhost, calculate_ghost_statistics};

pub fn record_statistics(ghost: &ParsedGhost) -> GhostStatistics {
    let mut stats = calculate_ghost_statistics(&ghost.frames, ghost.version);
    if ghost.version == 9 {
        stats.device_type = ghost.metadata.device_type;
        stats.percent_first_person = first_person(&ghost.frames);
    }
    stats
}

fn first_person(frames: &[GhostFrame]) -> Option<f64> {
    let mut state = frames.first()?;
    let mut driving = 0.0;
    let mut first = 0.0;
    // Initial state applies from race start, even when the first sample is later.
    let mut start = 0.0;
    for frame in frames {
        if !frame.time.is_finite() || frame.time < start {
            return None;
        }
        if frame.time > start && !state.ragdoll? {
            driving += frame.time - start;
            match state.camera_type? {
                1 => first += frame.time - start,
                0 => (),
                _ => return None,
            }
        }
        start = frame.time;
        state = frame;
    }
    (driving > 0.0).then(|| (first / driving * 10000.0).round() / 10000.0)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn frame(time: f64, camera: i32, ragdoll: bool) -> GhostFrame {
        GhostFrame {
            time,
            camera_type: Some(camera),
            ragdoll: Some(ragdoll),
            ..Default::default()
        }
    }
    #[test]
    fn coverage_only_matters_while_driving() {
        let mut frames = [
            frame(0., 1, false),
            frame(15., 0, false),
            frame(50., -1, true),
            frame(60., -1, true),
        ];
        assert_eq!(first_person(&frames), Some(0.3));
        assert_eq!(first_person(&frames[2..]), None);
        frames[1].camera_type = Some(-1);
        assert_eq!(first_person(&frames), None);
        frames[1].camera_type = None;
        assert_eq!(first_person(&frames), None);
    }
}
