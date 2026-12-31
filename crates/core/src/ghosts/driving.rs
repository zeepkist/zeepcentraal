use super::{GhostFrame, GhostStatistics, InputDevice, ParsedGhost, calculate_ghost_statistics};

pub fn record_statistics(ghost: &ParsedGhost) -> GhostStatistics {
    let mut stats = calculate_ghost_statistics(&ghost.frames, ghost.version);
    if ghost.version == 9 {
        stats.device_type = ghost.metadata.device_type;
        driving_statistics(&ghost.frames, &mut stats);
    }
    stats
}

fn driving_statistics(frames: &[GhostFrame], stats: &mut GhostStatistics) {
    let Some(mut state) = frames.first() else {
        return;
    };
    let mut driving = 0.0;
    let mut first = Some(0.0);
    let mut weights = [0.0; InputDevice::DEVICES.len()];
    let mut active = 0.0;
    // Initial state applies from race start, even when the first sample is later.
    let mut start = 0.0;
    for frame in frames {
        if !frame.time.is_finite() || frame.time < start {
            return;
        }
        let dt = frame.time - start;
        if dt > 0.0 && state.ragdoll.is_none() {
            return;
        }
        if dt > 0.0 && state.ragdoll == Some(false) {
            driving += dt;
            match state.camera_type {
                Some(1) => first = first.map(|time| time + dt),
                Some(0) => (),
                _ => first = None,
            }
            if let Some(mask) = state.device_type.filter(|mask| !mask.is_empty()) {
                let share = dt / f64::from(mask.bits().count_ones());
                active += dt;
                for (weight, flag) in weights.iter_mut().zip(InputDevice::DEVICES) {
                    if mask.contains(flag) {
                        *weight += share;
                    }
                }
            }
        }
        start = frame.time;
        state = frame;
    }
    if driving == 0.0 {
        return;
    }
    stats.percent_first_person = first.map(|time| (time / driving * 10000.0).round() / 10000.0);
    // Early V9 has only the run mask. Never infer a distribution from a nonzero mask.
    let shares = match stats.device_type {
        Some(mask) if mask.is_empty() && active == 0.0 => weights,
        Some(mask) if !mask.is_empty() && active > 0.0 => rounded_shares(weights, active),
        _ => return,
    };
    stats.afk = Some(active == 0.0);
    [
        stats.percent_input_keyboard,
        stats.percent_input_controller,
        stats.percent_input_wheel,
        stats.percent_input_other,
    ] = shares.map(Some);
}

// Allocate the remaining decimal units by largest remainder, breaking ties in flag order.
fn rounded_shares<const N: usize>(weights: [f64; N], active: f64) -> [f64; N] {
    let exact = weights.map(|weight| weight / active * 10_000.0);
    let mut units = exact.map(|value| value.floor() as usize);
    let mut order = std::array::from_fn::<_, N, _>(|i| i);
    order.sort_by(|&a, &b| exact[b].fract().total_cmp(&exact[a].fract()));
    let remaining = 10_000usize.saturating_sub(units.iter().sum());
    for i in order.into_iter().take(remaining) {
        units[i] += 1;
    }
    units.map(|value| value as f64 / 10_000.0)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn first_person(frames: &[GhostFrame]) -> Option<f64> {
        let mut stats = GhostStatistics::default();
        driving_statistics(frames, &mut stats);
        stats.percent_first_person
    }
    fn frame(time: f64, camera: i32, ragdoll: bool) -> GhostFrame {
        GhostFrame {
            time,
            camera_type: Some(camera),
            ragdoll: Some(ragdoll),
            ..Default::default()
        }
    }
    #[test]
    fn input_distribution() {
        let mix = InputDevice::KEYBOARD | InputDevice::CONTROLLER;
        let shares = |mask, frames: &[GhostFrame]| {
            let mut s = GhostStatistics {
                device_type: mask,
                ..Default::default()
            };
            driving_statistics(frames, &mut s);
            assert_eq!(
                s.afk,
                s.percent_input_keyboard
                    .map(|_| mask == Some(InputDevice::empty()))
            );
            [
                s.percent_input_keyboard,
                s.percent_input_controller,
                s.percent_input_wheel,
                s.percent_input_other,
            ]
        };
        let mut frames = [0., 60., 80., 90., 100., 110.].map(|t| frame(t, -1, false));
        assert_eq!(
            shares(Some(InputDevice::empty()), &frames),
            [Some(0.); InputDevice::DEVICES.len()]
        );
        assert_eq!(shares(None, &frames), [None; InputDevice::DEVICES.len()]);
        assert_eq!(
            shares(Some(mix), &frames),
            [None; InputDevice::DEVICES.len()]
        );
        frames[0].device_type = Some(InputDevice::KEYBOARD);
        frames[1].device_type = Some(InputDevice::CONTROLLER);
        frames[2].device_type = Some(mix);
        frames[4].device_type = Some(InputDevice::OTHER);
        frames[4].ragdoll = Some(true);
        assert_eq!(
            shares(Some(mix | InputDevice::OTHER), &frames),
            [0.7222, 0.2778, 0., 0.].map(Some)
        );
        frames[0].device_type =
            Some(InputDevice::KEYBOARD | InputDevice::STEERING_WHEEL | InputDevice::OTHER);
        assert_eq!(
            shares(frames[0].device_type, &frames[..2]),
            [0.3334, 0., 0.3333, 0.3333].map(Some)
        );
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
