use serde::{Deserialize, Serialize};

mod catalog;
pub mod cron;
pub mod ghost_audit;
pub mod handlers;
mod practice;
pub mod privacy;
pub mod queue;
pub mod retry;
pub mod runtime;
mod zsl_playlist;
mod zsl_warmup;

pub const FAST_CONCURRENCY: usize = 15;
pub const BULK_CONCURRENCY: usize = 15;
pub const VISIBILITY_SECONDS: i32 = 120;
pub const HEARTBEAT_SECONDS: u64 = 30;
pub const POLL_MILLISECONDS: u64 = 250;
pub const WORKSHOP_SCAN_BATCH_SIZE: usize = 10;

#[derive(Clone, Copy, Debug, Deserialize, Eq, Hash, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum TaskIdentifier {
    RefreshMedals,
    ReconcileRecordEligibility,
    FanOutRecordEligibility,
    GenerateUnsoaped,
    RefreshGlobalMetrics,
    BackfillRecordEligibility,
    ValidateRecordGhost,
    AuditRecordGhosts,
    BackfillLevelSimhash,
    BackfillRecordGhostStatistics,
    BackfillRecordGhostStatisticsBatch,
    PrunePointsHistory,
    RecoverLevelRequests,
    PrepareTrackTournamentLobbyAsset,
    PrepareZslPracticePlaylist,
    PrepareZslWarmupPlaylist,
    PrepareZslPlaylistRevision,
    ScanWorkshopBatch,
    ScanWorkshopItem,
    RotateTrackTournament,
    SyncPersonalBests,
    SyncWorkshopCatalog,
    UpdateLevelPointsHistory,
    UpdateLevelPointsHistoryBatch,
    UpdateLevelContributions,
    UpdateLevelRecordCounts,
    UpdateLevelScore,
    UpdateLevelScores,
    UpdatePlayerScore,
    UpdatePlayerScores,
    UpdateUserPointsHistory,
    UpdateUserPointsHistoryBatch,
}

impl TaskIdentifier {
    pub const ALL: [Self; 32] = [
        Self::RefreshMedals,
        Self::ReconcileRecordEligibility,
        Self::FanOutRecordEligibility,
        Self::GenerateUnsoaped,
        Self::RefreshGlobalMetrics,
        Self::BackfillRecordEligibility,
        Self::ValidateRecordGhost,
        Self::AuditRecordGhosts,
        Self::BackfillLevelSimhash,
        Self::BackfillRecordGhostStatistics,
        Self::BackfillRecordGhostStatisticsBatch,
        Self::PrunePointsHistory,
        Self::RecoverLevelRequests,
        Self::PrepareTrackTournamentLobbyAsset,
        Self::PrepareZslPracticePlaylist,
        Self::PrepareZslWarmupPlaylist,
        Self::PrepareZslPlaylistRevision,
        Self::ScanWorkshopBatch,
        Self::ScanWorkshopItem,
        Self::RotateTrackTournament,
        Self::SyncPersonalBests,
        Self::SyncWorkshopCatalog,
        Self::UpdateLevelPointsHistory,
        Self::UpdateLevelPointsHistoryBatch,
        Self::UpdateLevelContributions,
        Self::UpdateLevelRecordCounts,
        Self::UpdateLevelScore,
        Self::UpdateLevelScores,
        Self::UpdatePlayerScore,
        Self::UpdatePlayerScores,
        Self::UpdateUserPointsHistory,
        Self::UpdateUserPointsHistoryBatch,
    ];

    pub const fn as_str(self) -> &'static str {
        match self {
            Self::RefreshMedals => "refreshMedals",
            Self::ReconcileRecordEligibility => "reconcileRecordEligibility",
            Self::FanOutRecordEligibility => "fanOutRecordEligibility",
            Self::GenerateUnsoaped => "generateUnsoaped",
            Self::RefreshGlobalMetrics => "refreshGlobalMetrics",
            Self::BackfillRecordEligibility => "backfillRecordEligibility",
            Self::ValidateRecordGhost => "validateRecordGhost",
            Self::AuditRecordGhosts => "auditRecordGhosts",
            Self::BackfillLevelSimhash => "backfillLevelSimhash",
            Self::BackfillRecordGhostStatistics => "backfillRecordGhostStatistics",
            Self::BackfillRecordGhostStatisticsBatch => "backfillRecordGhostStatisticsBatch",
            Self::PrunePointsHistory => "prunePointsHistory",
            Self::RecoverLevelRequests => "recoverLevelRequests",
            Self::PrepareTrackTournamentLobbyAsset => "prepareTrackTournamentLobbyAsset",
            Self::PrepareZslPracticePlaylist => "prepareZslPracticePlaylist",
            Self::PrepareZslWarmupPlaylist => "prepareZslWarmupPlaylist",
            Self::PrepareZslPlaylistRevision => "prepareZslPlaylistRevision",
            Self::ScanWorkshopBatch => "scanWorkshopBatch",
            Self::ScanWorkshopItem => "scanWorkshopItem",
            Self::RotateTrackTournament => "rotateTrackTournament",
            Self::SyncPersonalBests => "syncPersonalBests",
            Self::SyncWorkshopCatalog => "syncWorkshopCatalog",
            Self::UpdateLevelPointsHistory => "updateLevelPointsHistory",
            Self::UpdateLevelPointsHistoryBatch => "updateLevelPointsHistoryBatch",
            Self::UpdateLevelContributions => "updateLevelContributions",
            Self::UpdateLevelRecordCounts => "updateLevelRecordCounts",
            Self::UpdateLevelScore => "updateLevelScore",
            Self::UpdateLevelScores => "updateLevelScores",
            Self::UpdatePlayerScore => "updatePlayerScore",
            Self::UpdatePlayerScores => "updatePlayerScores",
            Self::UpdateUserPointsHistory => "updateUserPointsHistory",
            Self::UpdateUserPointsHistoryBatch => "updateUserPointsHistoryBatch",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|task| task.as_str() == value)
    }

    pub const fn compatible(self) -> bool {
        !matches!(
            self,
            Self::FanOutRecordEligibility
                | Self::RefreshMedals
                | Self::GenerateUnsoaped
                | Self::RefreshGlobalMetrics
                | Self::PrepareZslPlaylistRevision
                | Self::RecoverLevelRequests
                | Self::RotateTrackTournament
                | Self::UpdateLevelContributions
                | Self::UpdateLevelRecordCounts
        )
    }

    pub const fn max_attempts(self) -> i32 {
        match self {
            Self::BackfillRecordGhostStatistics | Self::BackfillRecordGhostStatisticsBatch => 1,
            Self::PrepareTrackTournamentLobbyAsset
            | Self::PrepareZslPracticePlaylist
            | Self::PrepareZslWarmupPlaylist
            | Self::PrepareZslPlaylistRevision
            | Self::ScanWorkshopBatch
            | Self::ScanWorkshopItem => 5,
            _ => 3,
        }
    }

    pub fn validate_external_payload(self, payload: &serde_json::Value) -> bool {
        if matches!(
            self,
            Self::UpdateLevelRecordCounts
                | Self::RefreshMedals
                | Self::FanOutRecordEligibility
                | Self::GenerateUnsoaped
                | Self::RefreshGlobalMetrics
                | Self::PrepareZslPlaylistRevision
        ) {
            return false;
        }
        if self == Self::UpdatePlayerScores
            && ["afterUserId", "phase"]
                .iter()
                .any(|key| payload.get(*key).is_some())
        {
            return false;
        }
        if self == Self::BackfillRecordEligibility && payload.get("verify").is_some() {
            return false;
        }
        if self == Self::ScanWorkshopItem && payload.get("checkForUpdates").is_some() {
            return false;
        }
        if self == Self::AuditRecordGhosts
            && payload.as_object().is_some_and(|object| {
                object.keys().any(|key| {
                    matches!(
                        key.as_str(),
                        "afterLevelId"
                            | "afterLevelRecordId"
                            | "idLevels"
                            | "work"
                            | "auditRunId"
                            | "deferCount"
                    )
                })
            })
        {
            return false;
        }
        self.validate_payload(payload)
    }
    pub fn validate_payload(self, payload: &serde_json::Value) -> bool {
        let Some(object) = payload.as_object() else {
            return false;
        };
        let positive_i64 = |name: &str| {
            object
                .get(name)
                .and_then(serde_json::Value::as_i64)
                .is_some_and(|value| value > 0)
        };
        let positive_ids = |name: &str, maximum: usize| {
            object
                .get(name)
                .and_then(serde_json::Value::as_array)
                .is_some_and(|values| {
                    !values.is_empty()
                        && values.len() <= maximum
                        && values
                            .iter()
                            .all(|value| value.as_i64().is_some_and(|value| value > 0))
                })
        };
        let optional_bool = |name: &str| object.get(name).is_none_or(serde_json::Value::is_boolean);
        let optional_defer = || {
            object
                .get("deferCount")
                .is_none_or(|value| value.as_u64().is_some_and(|count| count <= 4))
        };
        match self {
            Self::GenerateUnsoaped => {
                object
                    .get("year")
                    .and_then(serde_json::Value::as_i64)
                    .is_some_and(|year| (2000..9999).contains(&year))
                    && object
                        .keys()
                        .all(|k| k == "year" || (k == "regenerate" && object[k].is_boolean()))
            }
            Self::RefreshGlobalMetrics => object.is_empty(),
            Self::RefreshMedals => {
                object.keys().all(|key| key == "idLevel")
                    && object.get("idLevel").is_none_or(|value| {
                        value
                            .as_i64()
                            .is_some_and(|id| (1..=i32::MAX.into()).contains(&id))
                    })
            }
            Self::FanOutRecordEligibility => serde_json::from_value::<
                zc_database::services::record_eligibility::EligibilityFanOut,
            >(payload.clone())
            .is_ok_and(|page| page.valid()),
            Self::ReconcileRecordEligibility => {
                object
                    .keys()
                    .all(|k| matches!(k.as_str(), "idLevel" | "deferCount"))
                    && positive_i64("idLevel")
                    && object["idLevel"]
                        .as_i64()
                        .is_some_and(|v| v <= i32::MAX.into())
                    && optional_defer()
            }
            Self::UpdatePlayerScores => {
                object.keys().all(|key| {
                    matches!(
                        key.as_str(),
                        "silent" | "afterUserId" | "phase" | "deferCount"
                    )
                }) && optional_bool("silent")
                    && optional_defer()
                    && object.get("afterUserId").is_none_or(|value| {
                        value
                            .as_i64()
                            .is_some_and(|id| (0..=i32::MAX.into()).contains(&id))
                    })
                    && object.get("phase").is_none_or(|value| {
                        value.as_str() == Some("ranks") && !object.contains_key("afterUserId")
                    })
            }
            Self::UpdateLevelRecordCounts => {
                object
                    .keys()
                    .all(|key| matches!(key.as_str(), "idLevel" | "afterUserId" | "deferCount"))
                    && positive_i64("idLevel")
                    && object["idLevel"]
                        .as_i64()
                        .is_some_and(|id| id <= i32::MAX.into())
                    && object.get("afterUserId").is_none_or(|value| {
                        value
                            .as_i64()
                            .is_some_and(|id| (0..=i32::MAX.into()).contains(&id))
                    })
                    && optional_defer()
            }
            Self::BackfillRecordEligibility => {
                object.keys().all(|k| {
                    matches!(
                        k.as_str(),
                        "afterLevelId" | "throughLevelId" | "deferCount" | "verify"
                    )
                }) && ["afterLevelId", "throughLevelId"].iter().all(|k| {
                    object.get(*k).is_none_or(|v| {
                        v.as_i64()
                            .is_some_and(|v| (0..=i32::MAX.into()).contains(&v))
                    })
                }) && optional_bool("verify")
                    && optional_defer()
            }
            Self::BackfillLevelSimhash => object.is_empty(),
            Self::ValidateRecordGhost => {
                object.len() == 1
                    && positive_i64("idRecord")
                    && object["idRecord"]
                        .as_i64()
                        .is_some_and(|id| id <= i32::MAX.into())
            }
            Self::AuditRecordGhosts => {
                object.keys().all(|key| {
                    matches!(
                        key.as_str(),
                        "recoverTimingFailures"
                            | "afterId"
                            | "throughId"
                            | "idRecord"
                            | "idLevel"
                            | "workshopId"
                            | "from"
                            | "to"
                            | "reasons"
                            | "afterLevelId"
                            | "afterLevelRecordId"
                            | "idLevels"
                            | "work"
                            | "auditRunId"
                            | "deferCount"
                    )
                }) && object
                    .get("recoverTimingFailures")
                    .is_none_or(|v| v.is_boolean())
                    && ["afterLevelId", "afterLevelRecordId"].iter().all(|key| {
                        object.get(*key).is_none_or(|v| {
                            v.as_i64().is_some_and(|n| n >= 0 && n <= i32::MAX.into())
                        })
                    })
                    && object.get("auditRunId").is_none_or(|v| {
                        v.as_str()
                            .is_some_and(|s| s.parse::<u64>().is_ok_and(|n| n > 0))
                    })
                    && object
                        .get("deferCount")
                        .is_none_or(|v| v.as_u64().is_some_and(|n| n <= 4))
                    && object
                        .get("idLevels")
                        .is_none_or(|v| valid_audit_ids(v, false))
                    && object.get("work").is_none_or(|v| {
                        v.as_object().is_some_and(|w| {
                            w.len() == 2
                                && w.get("recordIds")
                                    .is_some_and(|ids| valid_audit_ids(ids, true))
                                && w.get("next").is_some_and(|next| {
                                    next.is_null()
                                        || (next.get("work").is_none()
                                            && Self::AuditRecordGhosts.validate_payload(next))
                                })
                        })
                    })
                    && ["idRecord", "idLevel"].iter().all(|key| {
                        object.get(*key).is_none_or(|v| {
                            v.as_i64().is_some_and(|id| id > 0 && id <= i32::MAX.into())
                        })
                    })
                    && object.get("throughId").is_none_or(|v| {
                        v.as_i64()
                            .is_some_and(|id| id >= 0 && id <= i32::MAX.into())
                    })
                    && object.get("afterId").is_none_or(|v| {
                        v.as_i64()
                            .is_some_and(|id| id >= 0 && id <= i32::MAX.into())
                    })
                    && object.get("workshopId").is_none_or(|v| {
                        v.as_str()
                            .is_some_and(|s| s.parse::<i64>().is_ok_and(|id| id > 0))
                    })
                    && object.get("reasons").is_none_or(|value| {
                        value.as_array().is_some_and(|reasons| {
                            !reasons.is_empty()
                                && reasons.len() <= 2
                                && reasons.iter().all(|reason| {
                                    matches!(
                                        reason.as_str(),
                                        Some("invalid_splits" | "missing_ghost")
                                    )
                                })
                        })
                    })
                    && ["from", "to"].iter().all(|key| {
                        object.get(*key).is_none_or(|v| {
                            v.as_str().is_some_and(|s| {
                                s.len() <= 64 && s.parse::<jiff::Timestamp>().is_ok()
                            })
                        })
                    })
            }
            Self::ScanWorkshopItem => {
                object
                    .get("workshopId")
                    .and_then(serde_json::Value::as_str)
                    .is_some_and(valid_positive_decimal)
                    && optional_bool("checkForUpdates")
            }
            Self::ScanWorkshopBatch => {
                object
                    .get("workshopIds")
                    .and_then(serde_json::Value::as_array)
                    .is_some_and(|values| {
                        !values.is_empty()
                            && values.len() <= WORKSHOP_SCAN_BATCH_SIZE
                            && values
                                .iter()
                                .all(|value| value.as_str().is_some_and(valid_positive_decimal))
                    })
                    && optional_bool("fixZeepSDKExponentHashes")
            }
            Self::PrepareTrackTournamentLobbyAsset => positive_i64("idTournament"),
            Self::PrepareZslPracticePlaylist => {
                object.len() == 2
                    && positive_i64("roundId")
                    && object["roundId"]
                        .as_i64()
                        .is_some_and(|id| id <= i32::MAX as i64)
                    && object
                        .get("playlist")
                        .and_then(serde_json::Value::as_str)
                        .is_some_and(|url| zc_core::practice::validate_playlist_url(url).is_ok())
            }
            Self::PrepareZslWarmupPlaylist => {
                object.len() == 1
                    && positive_i64("roundId")
                    && object["roundId"]
                        .as_i64()
                        .is_some_and(|id| id <= i32::MAX as i64)
            }
            Self::PrepareZslPlaylistRevision => {
                object.len() == 1
                    && object
                        .get("revision")
                        .and_then(serde_json::Value::as_i64)
                        .is_some_and(|id| id > 0 && id <= i64::from(i32::MAX))
            }
            Self::UpdateLevelScore => {
                positive_i64("idLevel")
                    && object.get("idUser").is_none_or(|_| positive_i64("idUser"))
                    && optional_bool("reportOnly")
                    && optional_defer()
            }
            Self::UpdateLevelContributions => {
                let token = object
                    .get("projectionToken")
                    .and_then(serde_json::Value::as_str)
                    .is_some_and(|value| !value.is_empty() && value.len() <= 128);
                let cursor = (object.len() == 2 || object.len() == 3 || object.len() == 4)
                    && positive_i64("idLevel")
                    && object
                        .get("afterUserId")
                        .and_then(serde_json::Value::as_i64)
                        .is_some_and(|value| value >= 0)
                    && object
                        .get("deferCount")
                        .is_none_or(|value| value.as_u64().is_some_and(|count| count <= 4))
                    && (object.len() == 2 || token || object.contains_key("deferCount"))
                    && object.keys().all(|key| {
                        matches!(
                            key.as_str(),
                            "idLevel" | "afterUserId" | "projectionToken" | "deferCount"
                        )
                    });
                let repair = object.len() == 4
                    && positive_i64("idLevel")
                    && positive_i64("idUser")
                    && object
                        .get("deferCount")
                        .and_then(serde_json::Value::as_u64)
                        .is_some_and(|value| value <= 1_000_000)
                    && token;
                cursor || repair
            }
            Self::UpdateLevelScores => optional_bool("all") && optional_bool("reportOnly"),
            Self::UpdatePlayerScore => positive_i64("idUser") && optional_defer(),
            Self::RotateTrackTournament => object
                .get("type")
                .and_then(serde_json::Value::as_i64)
                .is_some_and(|value| matches!(value, 0..=2)),
            Self::BackfillRecordGhostStatisticsBatch => positive_ids("ids", 500),
            Self::UpdateLevelPointsHistoryBatch | Self::UpdateUserPointsHistoryBatch => {
                positive_ids("ids", usize::MAX)
                    || (object
                        .get("offset")
                        .and_then(serde_json::Value::as_i64)
                        .is_some_and(|value| value >= 0)
                        && positive_i64("limit"))
            }
            Self::BackfillRecordGhostStatistics => {
                object
                    .get("ids")
                    .is_none_or(|_| positive_ids("ids", usize::MAX))
                    && object.get("limit").is_none_or(|value| {
                        value
                            .as_i64()
                            .is_some_and(|value| (1..=500).contains(&value))
                    })
                    && object
                        .get("reparseGhostVersion")
                        .is_none_or(|value| value.as_i64() == Some(5))
                    && !(object.contains_key("ids") && object.contains_key("reparseGhostVersion"))
                    && object
                        .get("repairSurfaceStatistics")
                        .is_none_or(|value| value.as_bool() == Some(true))
                    && !(object.contains_key("repairSurfaceStatistics")
                        && (object.contains_key("ids")
                            || object.contains_key("reparseGhostVersion")))
                    && object.get("maxRecords").is_none_or(|value| {
                        object
                            .get("repairSurfaceStatistics")
                            .and_then(serde_json::Value::as_bool)
                            == Some(true)
                            && value
                                .as_i64()
                                .is_some_and(|count| (1..=500).contains(&count))
                    })
                    && ["throughRecordId", "beforeRecordId"].iter().all(|key| {
                        object.get(*key).is_none_or(|value| {
                            object
                                .get("repairSurfaceStatistics")
                                .and_then(serde_json::Value::as_bool)
                                == Some(true)
                                && value.as_i64().is_some_and(|id| {
                                    let minimum = if *key == "beforeRecordId" { 1 } else { 0 };
                                    id >= minimum && id <= i32::MAX.into()
                                })
                        })
                    })
            }
            Self::SyncWorkshopCatalog => {
                optional_bool("all")
                    && optional_bool("fixZeepSDKExponentHashes")
                    && object
                        .get("repairZslAuthors")
                        .is_none_or(|value| value.as_bool() == Some(true))
                    && !(object
                        .get("repairZslAuthors")
                        .and_then(serde_json::Value::as_bool)
                        == Some(true)
                        && (object.get("all").and_then(serde_json::Value::as_bool) == Some(true)
                            || object
                                .get("fixZeepSDKExponentHashes")
                                .and_then(serde_json::Value::as_bool)
                                == Some(true)))
            }
            _ => true,
        }
    }
}

fn valid_positive_decimal(value: &str) -> bool {
    !value.is_empty() && !value.starts_with('0') && value.bytes().all(|byte| byte.is_ascii_digit())
}

fn valid_audit_ids(value: &serde_json::Value, allow_empty: bool) -> bool {
    value.as_array().is_some_and(|ids| {
        ids.len() <= 1000
            && (allow_empty || !ids.is_empty())
            && ids
                .iter()
                .all(|v| v.as_i64().is_some_and(|n| n > 0 && n <= i32::MAX.into()))
            && ids
                .iter()
                .filter_map(|v| v.as_i64())
                .collect::<std::collections::BTreeSet<_>>()
                .len()
                == ids.len()
    })
}

#[cfg(test)]
mod tests {
    use super::TaskIdentifier;

    #[test]
    fn tournament_rotation_accepts_daily_type_without_other_payload_changes() {
        let task = TaskIdentifier::RotateTrackTournament;
        for kind in [0, 1, 2] {
            assert!(task.validate_payload(&serde_json::json!({"type":kind})));
        }
        for payload in [
            serde_json::json!({"type":3}),
            serde_json::json!({"type":-1}),
            serde_json::json!({"type":"2"}),
            serde_json::json!({}),
        ] {
            assert!(!task.validate_payload(&payload));
        }
    }

    #[test]
    fn timing_recovery_is_an_explicit_boolean_and_survives_continuation() {
        use serde_json::json;
        let task = TaskIdentifier::AuditRecordGhosts;
        assert!(
            task.validate_external_payload(
                &json!({"recoverTimingFailures":true,"idRecord":4107620})
            )
        );
        assert!(task.validate_external_payload(&json!({"recoverTimingFailures":false})));
        assert!(!task.validate_external_payload(&json!({"recoverTimingFailures":"true"})));
        let checkpoint = json!({"recoverTimingFailures":true,"work":{"recordIds":[4107620],"next":{"recoverTimingFailures":true,"afterLevelId":1,"afterLevelRecordId":4107620,"throughId":4107621}}});
        assert!(task.validate_payload(&checkpoint));
        assert!(!task.validate_external_payload(&checkpoint));
    }
    #[test]
    fn player_score_phases_keep_external_payloads_compatible() {
        use serde_json::json;
        let task = TaskIdentifier::UpdatePlayerScores;
        for payload in [json!({}), json!({"silent":true}), json!({"silent":false})] {
            assert!(task.validate_external_payload(&payload));
        }
        for payload in [
            json!({"afterUserId":200}),
            json!({"silent":true,"afterUserId":0,"deferCount":4}),
            json!({"silent":false,"phase":"ranks","deferCount":2}),
        ] {
            assert!(task.validate_payload(&payload));
            assert!(!task.validate_external_payload(&payload));
        }
        for payload in [
            json!({"afterUserId":-1}),
            json!({"afterUserId":2147483648_i64}),
            json!({"afterUserId":1.5}),
            json!({"phase":"unknown"}),
            json!({"phase":"ranks","afterUserId":200}),
            json!({"silent":1}),
            json!({"phase":"ranks","deferCount":5}),
        ] {
            assert!(!task.validate_payload(&payload));
        }
    }

    #[test]
    fn surface_repair_modes_and_cursors_are_validated() {
        use serde_json::json;
        let task = TaskIdentifier::BackfillRecordGhostStatistics;
        for payload in [
            json!({"repairSurfaceStatistics":true}),
            json!({"repairSurfaceStatistics":true,"limit":50,"maxRecords":50,"throughRecordId":100,"beforeRecordId":99}),
        ] {
            assert!(task.validate_payload(&payload));
            assert!(task.validate_external_payload(&payload));
        }
        for payload in [
            json!({"repairSurfaceStatistics":false}),
            json!({"repairSurfaceStatistics":true,"ids":[1]}),
            json!({"repairSurfaceStatistics":true,"reparseGhostVersion":5}),
            json!({"repairSurfaceStatistics":true,"throughRecordId":-1}),
            json!({"repairSurfaceStatistics":true,"beforeRecordId":0}),
            json!({"repairSurfaceStatistics":true,"maxRecords":501}),
            json!({"throughRecordId":1}),
            json!({"maxRecords":50}),
        ] {
            assert!(!task.validate_payload(&payload), "{payload}");
        }
    }

    #[test]
    fn record_count_cursors_are_bounded_and_internal() {
        use serde_json::json;
        let task = TaskIdentifier::UpdateLevelRecordCounts;
        assert!(task.validate_payload(&json!({"idLevel":1})));
        assert!(task.validate_payload(&json!({"idLevel":1,"afterUserId":50})));
        assert!(!task.compatible());
        assert!(!task.validate_external_payload(&json!({"idLevel":1})));
        for invalid in [
            json!({"idLevel":0}),
            json!({"idLevel":2147483648_i64}),
            json!({"idLevel":1,"afterUserId":-1}),
            json!({"idLevel":1,"afterUserId":2147483648_i64}),
            json!({"idLevel":1,"other":true}),
        ] {
            assert!(!task.validate_payload(&invalid));
        }
    }

    #[test]
    fn unsoaped_is_internal_and_requires_an_explicit_year() {
        let task = super::TaskIdentifier::GenerateUnsoaped;
        let payload = serde_json::json!({"year":2026});
        assert!(task.validate_payload(&payload));
        assert!(!task.validate_external_payload(&payload));
        assert!(!task.compatible());
        assert!(task.validate_payload(&serde_json::json!({"year":2026,"regenerate":true})));
        for invalid in [
            serde_json::json!({}),
            serde_json::json!({"year":1}),
            serde_json::json!({"year":2026,"regenerate":1}),
        ] {
            assert!(!task.validate_payload(&invalid));
        }
    }

    #[test]
    fn task_registry_round_trips_all_identifiers() {
        assert_eq!(super::TaskIdentifier::ALL.len(), 32);
        for task in super::TaskIdentifier::ALL {
            assert_eq!(super::TaskIdentifier::parse(task.as_str()), Some(task));
        }
    }

    #[test]
    fn zsl_revision_jobs_accept_only_internal_revision_ids() {
        let task = TaskIdentifier::PrepareZslPlaylistRevision;
        let payload = serde_json::json!({"revision": 1});
        assert!(task.validate_payload(&payload));
        assert!(!task.validate_external_payload(&payload));
        assert!(!task.validate_payload(&serde_json::json!({"revision": 0})));
        assert!(!task.validate_payload(&serde_json::json!({"revision": 1, "source": "raw"})));
    }
    #[test]
    fn medal_refresh_payloads_are_bounded_and_internal() {
        let task = TaskIdentifier::RefreshMedals;
        assert!(task.validate_payload(&serde_json::json!({})));
        assert!(task.validate_payload(&serde_json::json!({"idLevel": 1})));
        for invalid in [
            serde_json::json!({"idLevel": 0}),
            serde_json::json!({"idLevel": 2147483648_i64}),
            serde_json::json!({"idLevel": 1,"all": true}),
        ] {
            assert!(!task.validate_payload(&invalid));
        }
        assert!(!task.validate_external_payload(&serde_json::json!({"idLevel":1})));
        assert!(!task.compatible());
    }
    #[test]
    fn eligibility_fan_out_is_internal_and_bounds_pages() {
        use serde_json::json;
        let payload =
            json!({"operationId":"123","userIds":(1..=250).collect::<Vec<i32>>(),"afterUserId":0});
        assert!(TaskIdentifier::FanOutRecordEligibility.validate_payload(&payload));
        assert!(!TaskIdentifier::FanOutRecordEligibility.validate_external_payload(&payload));
        assert!(!TaskIdentifier::FanOutRecordEligibility.compatible());
        let mut page: zc_database::services::record_eligibility::EligibilityFanOut =
            serde_json::from_value(payload).unwrap();
        assert_eq!(page.page(), (1..=100).collect::<Vec<_>>());
        assert!(page.has_next());
        page.after_user_id = 200;
        assert_eq!(page.page(), (201..=250).collect::<Vec<_>>());
        assert!(!page.has_next());
        for payload in [
            json!({"operationId":"bad:key","userIds":[1],"afterUserId":0}),
            json!({"operationId":"123","userIds":[2,1],"afterUserId":0}),
            json!({"operationId":"123","userIds":[1,1],"afterUserId":0}),
            json!({"operationId":"123","userIds":[0],"afterUserId":0}),
        ] {
            assert!(!TaskIdentifier::FanOutRecordEligibility.validate_payload(&payload));
        }
    }

    #[test]
    fn eligibility_tasks_bound_cursors_and_keep_verification_internal() {
        use serde_json::json;
        assert!(TaskIdentifier::ReconcileRecordEligibility.validate_payload(&json!({"idLevel":1})));
        assert!(
            !TaskIdentifier::ReconcileRecordEligibility.validate_payload(&json!({"idLevel":0}))
        );
        assert!(
            !TaskIdentifier::ReconcileRecordEligibility
                .validate_payload(&json!({"idLevel":2147483648_i64}))
        );
        assert!(TaskIdentifier::BackfillRecordEligibility.validate_external_payload(&json!({})));
        assert!(
            TaskIdentifier::BackfillRecordEligibility
                .validate_payload(&json!({"verify":true,"afterLevelId":100,"throughLevelId":200}))
        );
        assert!(
            !TaskIdentifier::BackfillRecordEligibility
                .validate_external_payload(&json!({"verify":true}))
        );
        assert!(
            !TaskIdentifier::BackfillRecordEligibility
                .validate_payload(&json!({"afterLevelId":-1}))
        );
        assert!(!TaskIdentifier::UpdatePlayerScores.validate_payload(&json!({"silent":"yes"})));
    }

    #[test]
    fn audit_checkpoints_are_bounded_and_private() {
        use serde_json::json;
        let payload = json!({"auditRunId":"42","work":{"recordIds":[1,2],"next":{"afterLevelId":1,"afterLevelRecordId":2,"throughId":200}}});
        assert!(TaskIdentifier::AuditRecordGhosts.validate_payload(&payload));
        assert!(!TaskIdentifier::AuditRecordGhosts.validate_external_payload(&payload));
        for ids in [
            json!([0]),
            json!([1, 1]),
            json!((1..=1001).collect::<Vec<_>>()),
        ] {
            assert!(
                !TaskIdentifier::AuditRecordGhosts
                    .validate_payload(&json!({"work":{"recordIds":ids,"next":null}}))
            );
        }
        assert!(!TaskIdentifier::AuditRecordGhosts.validate_payload(
            &json!({"work":{"recordIds":[],"next":{"work":{"recordIds":[],"next":null}}}})
        ));
    }
    #[test]
    fn payload_validation_matches_allowlist_contract() {
        use serde_json::json;
        assert!(
            TaskIdentifier::PrepareZslWarmupPlaylist
                .validate_external_payload(&json!({"roundId":50}))
        );
        for payload in [
            json!({"roundId":0}),
            json!({"roundId":2147483648_i64}),
            json!({"roundId":50,"extra":true}),
        ] {
            assert!(!TaskIdentifier::PrepareZslWarmupPlaylist.validate_external_payload(&payload));
        }
        assert!(TaskIdentifier::ValidateRecordGhost.compatible());
        assert!(TaskIdentifier::ValidateRecordGhost.validate_payload(&json!({"idRecord":1})));
        assert!(!TaskIdentifier::ValidateRecordGhost.validate_payload(&json!({"idRecord":0})));
        assert!(TaskIdentifier::AuditRecordGhosts.validate_payload(&json!({})));
        assert!(TaskIdentifier::AuditRecordGhosts.validate_payload(&json!({"afterId":100,"throughId":200,"idLevel":2,"workshopId":"3","from":"2026-01-01T00:00:00Z","to":"2027-01-01T00:00:00Z"})));
        for bound in [json!(-1), json!(2147483648_i64), json!("200")] {
            assert!(
                !TaskIdentifier::AuditRecordGhosts.validate_payload(&json!({"throughId":bound}))
            );
        }
        assert!(TaskIdentifier::AuditRecordGhosts.validate_payload(
            &json!({"idRecord":1276,"reasons":["invalid_splits","missing_ghost"]})
        ));
        for reasons in [
            json!([]),
            json!(["wrong_steam_id"]),
            json!(["missing_ghost", "missing_ghost", "missing_ghost"]),
        ] {
            assert!(
                !TaskIdentifier::AuditRecordGhosts.validate_payload(&json!({"reasons":reasons}))
            );
        }
        assert!(TaskIdentifier::AuditRecordGhosts.validate_payload(
            &json!({"afterId":100,"idLevel":2,"workshopId":"3","from":"2026-01-01T00:00:00Z"})
        ));
        assert!(!TaskIdentifier::AuditRecordGhosts.validate_payload(&json!({"from":"invalid"})));
        assert!(!TaskIdentifier::AuditRecordGhosts.validate_payload(&json!({"delete":true})));
        assert!(TaskIdentifier::BackfillLevelSimhash.compatible());
        assert_eq!(TaskIdentifier::BackfillLevelSimhash.max_attempts(), 3);
        assert!(TaskIdentifier::BackfillLevelSimhash.validate_payload(&json!({})));
        assert!(!TaskIdentifier::BackfillLevelSimhash.validate_payload(&json!({"all":true})));
        assert!(!TaskIdentifier::BackfillLevelSimhash.validate_payload(&json!([])));
        assert!(TaskIdentifier::UpdateLevelScores.validate_payload(&json!({"all": true})));
        assert!(!TaskIdentifier::UpdateLevelScores.validate_payload(&json!({"all": 1})));
        assert!(TaskIdentifier::UpdateLevelContributions.validate_payload(
            &json!({"idLevel": 1, "afterUserId": 0, "projectionToken": "token"})
        ));
        assert!(
            TaskIdentifier::UpdateLevelContributions
                .validate_payload(&json!({"idLevel": 1, "afterUserId": 0}))
        );
        assert!(
            TaskIdentifier::UpdateLevelContributions
                .validate_payload(&json!({"idLevel": 1, "afterUserId": 50, "deferCount": 2}))
        );
        assert!(
            !TaskIdentifier::UpdateLevelContributions
                .validate_payload(&json!({"idLevel": 1, "afterUserId": 50, "deferCount": 5}))
        );
        assert!(TaskIdentifier::UpdateLevelContributions.validate_payload(
            &json!({"idLevel": 1, "idUser": 2, "projectionToken": "token", "deferCount": 0})
        ));
        assert!(!TaskIdentifier::UpdateLevelContributions.validate_payload(
            &json!({"idLevel": 1, "afterUserId": 0, "idUser": 2, "projectionToken": "token", "deferCount": 0})
        ));
        assert!(!TaskIdentifier::UpdateLevelContributions.compatible());
        assert!(
            TaskIdentifier::SyncWorkshopCatalog
                .validate_payload(&json!({"repairZslAuthors": true}))
        );
        assert!(
            !TaskIdentifier::SyncWorkshopCatalog
                .validate_payload(&json!({"repairZslAuthors": true, "all": true}))
        );
        assert!(
            !TaskIdentifier::ScanWorkshopBatch.validate_payload(
                &json!({"workshopIds": ["1"], "fixZeepSDKExponentHashes": "yes"})
            )
        );
    }
}
