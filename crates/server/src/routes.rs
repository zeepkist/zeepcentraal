use crate::{
    AppState, auth,
    problem::{
        AUTH_INVALID_TOKEN, AUTH_MISSING_REQUIRED_FIELDS, AUTH_MOD_OUTDATED,
        AUTH_STEAM_AUTHENTICATION_FAILED, AUTH_STEAM_ID_MISMATCH, AUTH_USER_NOT_FOUND,
        INVALID_REQUEST, LEVEL_NOT_FOUND, Problem, VOTE_MISSING_PARAMS,
    },
};
use axum::{
    Json,
    extract::{Path, State},
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::IntoResponse,
};
use base64::{Engine, engine::general_purpose::STANDARD};
use serde::{Deserialize, Serialize};
use std::{
    sync::Arc,
    time::{SystemTime, UNIX_EPOCH},
};
use zc_core::jwt::Provider;
use zc_database::services::discord::DiscordLinkStatus;
use zc_database::services::record::{RecordSubmission, RecordSubmissionResult};
use zc_jobs::{TaskIdentifier, queue::JobLane};

type ApiResult<T> = Result<T, Problem>;

#[derive(Serialize, utoipa::ToSchema)]
pub struct Health {
    status: &'static str,
}

#[utoipa::path(get, path = "/healthz", responses((status = 200, body = Health)))]
pub async fn health() -> Json<Health> {
    Json(Health { status: "ok" })
}

#[utoipa::path(
    get,
    path = "/readyz",
    responses(
        (status = 200, body = Health),
        (status = 503, description = "Database unavailable")
    )
)]
pub async fn ready(State(state): State<Arc<AppState>>) -> ApiResult<Json<Health>> {
    if !state.database_readiness.is_ready() {
        return Err(Problem::service_unavailable());
    }
    if let Err(error) = state.database.ping().await {
        state.database_readiness.set(false);
        return Err(Problem::unavailable(error));
    }
    Ok(Json(Health { status: "ok" }))
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct LoginBody {
    mod_version: String,
    steam_id: String,
    authentication_ticket: String,
}

#[derive(Serialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct TokenBody {
    access_token: String,
    access_token_expiry: i64,
    refresh_token: String,
    refresh_token_expiry: i64,
}

#[derive(Serialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct LoginResponse {
    #[serde(flatten)]
    tokens: TokenBody,
    colour: String,
}

#[utoipa::path(post, path = "/auth/login", request_body = LoginBody, responses((status = 200, body = LoginResponse), (status = 400), (status = 401), (status = 500)))]
pub async fn login_gtr(
    State(state): State<Arc<AppState>>,
    Json(body): Json<LoginBody>,
) -> ApiResult<Json<LoginResponse>> {
    if body.mod_version.is_empty()
        || body.steam_id.is_empty()
        || body.authentication_ticket.is_empty()
    {
        return Err(Problem::code(
            StatusCode::BAD_REQUEST,
            AUTH_MISSING_REQUIRED_FIELDS,
        ));
    }
    require_current_mod(&state, &body.mod_version).await?;
    let steam =
        state.config.steam.as_ref().ok_or_else(|| {
            Problem::code(StatusCode::UNAUTHORIZED, AUTH_STEAM_AUTHENTICATION_FAILED)
        })?;
    let authenticated = steam
        .authenticate_ticket(&body.authentication_ticket)
        .await
        .map_err(|error| {
            tracing::warn!(error = %error, "Steam ticket authentication failed");
            Problem::code(StatusCode::UNAUTHORIZED, AUTH_STEAM_AUTHENTICATION_FAILED)
        })?;
    if authenticated != body.steam_id {
        return Err(Problem::code(
            StatusCode::UNAUTHORIZED,
            AUTH_STEAM_ID_MISMATCH,
        ));
    }
    let steam_id = body
        .steam_id
        .parse()
        .map_err(|_| Problem::code(StatusCode::UNAUTHORIZED, AUTH_STEAM_AUTHENTICATION_FAILED))?;
    let steam_user = steam
        .user(&body.steam_id)
        .await
        .map_err(Problem::internal)?;
    let zc_database::services::LoginAccount { user, colour } = state
        .database
        .upsert_user(steam_id, &steam_user.personaname)
        .await
        .map_err(Problem::internal)?;
    if user.banned {
        return Err(Problem::code(StatusCode::UNAUTHORIZED, AUTH_INVALID_TOKEN));
    }
    let tokens = issue_session(&state, user.id, Provider::Gtr, &body.steam_id, None).await?;
    crate::privacy::restore_login_name(&state, &user, Some(steam_user.personaname)).await;
    Ok(Json(LoginResponse { tokens, colour }))
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct RefreshBody {
    mod_version: String,
    steam_id: String,
    login_token: String,
    refresh_token: String,
}

#[utoipa::path(post, path = "/auth/refresh", request_body = RefreshBody, responses((status = 200, body = TokenBody), (status = 400), (status = 401)))]
pub async fn refresh_gtr_session(
    State(state): State<Arc<AppState>>,
    Json(body): Json<RefreshBody>,
) -> ApiResult<Json<TokenBody>> {
    if body.mod_version.is_empty()
        || body.steam_id.is_empty()
        || body.login_token.is_empty()
        || body.refresh_token.is_empty()
    {
        return Err(Problem::code(
            StatusCode::BAD_REQUEST,
            AUTH_MISSING_REQUIRED_FIELDS,
        ));
    }
    require_current_mod(&state, &body.mod_version).await?;
    let steam_id = body
        .steam_id
        .parse()
        .map_err(|_| Problem::code(StatusCode::UNAUTHORIZED, AUTH_USER_NOT_FOUND))?;
    let user = state
        .database
        .get_user(steam_id)
        .await
        .map_err(Problem::internal)?
        .ok_or_else(|| Problem::code(StatusCode::UNAUTHORIZED, AUTH_USER_NOT_FOUND))?;
    if user.banned {
        return Err(Problem::code(StatusCode::UNAUTHORIZED, AUTH_INVALID_TOKEN));
    }
    let pair = state
        .config
        .jwt
        .issue(Provider::Gtr, &body.steam_id, None)
        .map_err(Problem::internal)?;
    let rotated = state
        .database
        .rotate_auth(
            &body.refresh_token,
            zc_database::services::AuthRecord {
                id_user: user.id,
                access_token: &pair.access_token,
                access_token_expiry: pair.access_token_expiry,
                refresh_token: &pair.refresh_token,
                refresh_token_expiry: pair.refresh_token_expiry,
                provider: "gtr",
            },
        )
        .await
        .map_err(Problem::internal)?;
    if !rotated {
        return Err(Problem::code(StatusCode::UNAUTHORIZED, AUTH_INVALID_TOKEN));
    }
    Ok(Json(token_body(pair)))
}

async fn issue_session(
    state: &AppState,
    id_user: i32,
    provider: Provider,
    steam_id: &str,
    discord_id: Option<&str>,
) -> ApiResult<TokenBody> {
    let pair = state
        .config
        .jwt
        .issue(provider, steam_id, discord_id)
        .map_err(Problem::internal)?;
    state
        .database
        .insert_auth(zc_database::services::AuthRecord {
            id_user,
            access_token: &pair.access_token,
            access_token_expiry: pair.access_token_expiry,
            refresh_token: &pair.refresh_token,
            refresh_token_expiry: pair.refresh_token_expiry,
            provider: match provider {
                Provider::Gtr => "gtr",
                Provider::Steam => "steam",
                Provider::Discord => "discord",
            },
        })
        .await
        .map_err(Problem::internal)?;
    Ok(token_body(pair))
}

fn token_body(pair: zc_core::jwt::TokenPair) -> TokenBody {
    TokenBody {
        access_token: pair.access_token,
        access_token_expiry: pair.access_token_expiry,
        refresh_token: pair.refresh_token,
        refresh_token_expiry: pair.refresh_token_expiry,
    }
}

async fn require_current_mod(state: &AppState, version: &str) -> ApiResult<()> {
    let outdated = state.database.is_mod_outdated(version).await;
    crate::mod_telemetry::record_outdated(outdated);
    if outdated {
        Err(Problem::code(StatusCode::BAD_REQUEST, AUTH_MOD_OUTDATED))
    } else {
        Ok(())
    }
}

#[derive(Deserialize, utoipa::ToSchema)]
pub struct FavouriteBody {
    hash: String,
}

#[utoipa::path(post, path = "/favourite/add", request_body = FavouriteBody, responses((status = 200), (status = 400), (status = 401)))]
pub async fn add_favourite(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<FavouriteBody>,
) -> ApiResult<StatusCode> {
    let user = authenticated_user(&state, &headers, false).await?;
    let level = state
        .database
        .get_level_by_xx_hash(&body.hash)
        .await
        .map_err(Problem::internal)?
        .ok_or_else(|| Problem::code(StatusCode::BAD_REQUEST, LEVEL_NOT_FOUND))?;
    state
        .database
        .add_favourite(user.id, level.id)
        .await
        .map_err(Problem::internal)?;
    Ok(StatusCode::OK)
}

#[utoipa::path(post, path = "/favourite/remove", request_body = FavouriteBody, responses((status = 200), (status = 400), (status = 401)))]
pub async fn remove_favourite(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<FavouriteBody>,
) -> ApiResult<StatusCode> {
    let user = authenticated_user(&state, &headers, false).await?;
    if let Some(level) = state
        .database
        .get_level_by_xx_hash(&body.hash)
        .await
        .map_err(Problem::internal)?
    {
        state
            .database
            .remove_favourite(user.id, level.id)
            .await
            .map_err(Problem::internal)?;
    }
    Ok(StatusCode::OK)
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct VoteBody {
    hash: String,
    value: i32,
}

#[utoipa::path(post, path = "/vote/submit", request_body = VoteBody, responses((status = 200), (status = 400), (status = 401)))]
pub async fn submit_vote(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<VoteBody>,
) -> ApiResult<StatusCode> {
    if !valid_xxh128(&body.hash) || !(-2..=2).contains(&body.value) {
        return Err(Problem::code(StatusCode::BAD_REQUEST, VOTE_MISSING_PARAMS));
    }
    let user = authenticated_user(&state, &headers, false).await?;
    let level = state
        .database
        .get_level_by_xx_hash(&body.hash)
        .await
        .map_err(Problem::internal)?
        .ok_or_else(|| Problem::code(StatusCode::BAD_REQUEST, LEVEL_NOT_FOUND))?;
    state
        .database
        .upsert_vote(user.id, level.id, body.value)
        .await
        .map_err(Problem::internal)?;
    Ok(StatusCode::OK)
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct GtrLevelRequest {
    workshop_id: String,
    hash: String,
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct WebLevelRequest {
    workshop_id: String,
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(untagged)]
pub enum LevelRequestBody {
    Gtr(GtrLevelRequest),
    Web(WebLevelRequest),
}

#[utoipa::path(post, path = "/level/request", request_body = LevelRequestBody, responses((status = 200), (status = 400), (status = 401)))]
pub async fn request_level(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<LevelRequestBody>,
) -> ApiResult<StatusCode> {
    let (workshop_id, hash) = match &body {
        LevelRequestBody::Gtr(body) => {
            auth::user(&headers, &state, true).await?;
            let workshop_id = positive_i64(&body.workshop_id)
                .ok_or_else(|| Problem::code(StatusCode::BAD_REQUEST, INVALID_REQUEST))?;
            if !valid_xxh128(&body.hash) {
                return Err(Problem::code(StatusCode::BAD_REQUEST, INVALID_REQUEST));
            }
            if state
                .database
                .get_level_by_xx_hash(&body.hash)
                .await
                .map_err(Problem::internal)?
                .is_some()
            {
                return Ok(StatusCode::OK);
            }
            (workshop_id, Some(body.hash.as_str()))
        }
        LevelRequestBody::Web(body) => {
            let claims = auth::user(&headers, &state, false)
                .await
                .map_err(|mut error| {
                    error.status = StatusCode::UNAUTHORIZED;
                    error
                })?;
            if !matches!(claims.provider, Provider::Steam | Provider::Discord) {
                return Err(Problem::code(StatusCode::UNAUTHORIZED, AUTH_INVALID_TOKEN));
            }
            let workshop_id = positive_i64(&body.workshop_id)
                .filter(|_| body.workshop_id.bytes().all(|byte| byte.is_ascii_digit()))
                .ok_or_else(|| Problem::code(StatusCode::BAD_REQUEST, INVALID_REQUEST))?;
            active_account(&state, &claims.steamid).await?;
            (workshop_id, None)
        }
    };
    state
        .queue
        .enqueue_workshop_scan_request(workshop_id, hash)
        .await
        .map_err(Problem::internal)?;
    Ok(StatusCode::OK)
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct RecordSubmissionBody {
    level: String,
    hash: String,
    workshop_id: Option<String>,
    time: f32,
    splits: Vec<f32>,
    speeds: Vec<f32>,
    ghost_data: String,
    game_version: String,
    mod_version: String,
}

impl RecordSubmissionBody {
    pub(super) fn diagnostics(&self) -> crate::mod_telemetry::RecordSubmissionDiagnostics {
        use crate::mod_telemetry::{RecordSubmissionDiagnostics, RecordSubmissionIdentifiers};
        RecordSubmissionDiagnostics::new(
            RecordSubmissionIdentifiers::new(&self.level, &self.hash, self.workshop_id.as_deref()),
            &self.game_version,
            &self.mod_version,
            self.ghost_data.len(),
            self.splits.len(),
            self.speeds.len(),
        )
    }

    pub(super) fn decode_ghost(&self) -> ApiResult<Vec<u8>> {
        let bytes = STANDARD
            .decode(&self.ghost_data)
            .map_err(|_| submission_parameter_problem(&["GhostData.invalid_base64"]))?;
        ensure_submission_ghost_size(bytes.len())?;
        Ok(bytes)
    }

    fn parameter_errors(
        &self,
        valid_workshop_id: bool,
        decoded_size: Option<usize>,
    ) -> Vec<&'static str> {
        use zc_core::ghosts::MAX_GHOST_COMPRESSED_BYTES;
        [
            (self.level.is_empty(), "Level.empty"),
            (!valid_xxh128(&self.hash), "Hash.invalid"),
            (!valid_workshop_id, "WorkshopId.invalid"),
            (!self.time.is_finite() || self.time <= 0.0, "Time.invalid"),
            (
                self.splits.iter().any(|value| !value.is_finite()),
                "Splits.non_finite",
            ),
            (
                self.speeds.iter().any(|value| !value.is_finite()),
                "Speeds.non_finite",
            ),
            (self.ghost_data.is_empty(), "GhostData.empty"),
            (
                !self.ghost_data.len().is_multiple_of(4),
                "GhostData.invalid_base64_length",
            ),
            (
                decoded_size.is_none_or(|size| size > MAX_GHOST_COMPRESSED_BYTES),
                "GhostData.compressed_size_limit",
            ),
            (self.game_version.is_empty(), "GameVersion.empty"),
            (self.mod_version.is_empty(), "ModVersion.empty"),
        ]
        .into_iter()
        .filter_map(|(invalid, reason)| invalid.then_some(reason))
        .collect()
    }
}

fn submission_parameter_problem(errors: &[&'static str]) -> Problem {
    crate::mod_telemetry::submission_validation_errors(errors);
    Problem::code(
        StatusCode::BAD_REQUEST,
        crate::problem::RECORD_SUBMIT_MISSING_PARAMS,
    )
}

pub(super) fn ensure_submission_ghost_size(length: usize) -> ApiResult<()> {
    if length > zc_core::ghosts::MAX_GHOST_COMPRESSED_BYTES {
        return Err(submission_parameter_problem(&[
            "GhostData.compressed_size_limit",
        ]));
    }
    Ok(())
}

pub(super) fn submission_ghost_result<T>(
    result: Result<T, zc_core::ghosts::GhostError>,
) -> ApiResult<T> {
    result.map_err(|_| submission_parameter_problem(&["GhostData.invalid_ghost"]))
}

#[utoipa::path(
    post,
    path = "/record/submit",
    request_body = RecordSubmissionBody,
    responses((status = 200), (status = 400), (status = 401), (status = 503))
)]
pub async fn submit_record(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<RecordSubmissionBody>,
) -> ApiResult<StatusCode> {
    use crate::problem::RECORD_SUBMIT_FAILED;
    use sha2::{Digest, Sha256};
    use zc_core::ghosts::record_statistics;

    crate::mod_telemetry::capture_submission(|| body.diagnostics());

    let workshop_id = body
        .workshop_id
        .as_deref()
        .map(str::parse::<i64>)
        .transpose()
        .ok()
        .flatten();
    let valid_workshop_id = body.workshop_id.is_none() || workshop_id.is_some_and(|id| id > 0);
    let padding =
        usize::from(body.ghost_data.ends_with('=')) + usize::from(body.ghost_data.ends_with("=="));
    let decoded_size = body
        .ghost_data
        .len()
        .checked_mul(3)
        .map(|value| value / 4)
        .and_then(|value| value.checked_sub(padding));
    let parameter_errors = body.parameter_errors(valid_workshop_id, decoded_size);
    if !parameter_errors.is_empty() {
        return Err(submission_parameter_problem(&parameter_errors));
    }
    require_current_mod(&state, &body.mod_version).await?;
    let user = authenticated_user(&state, &headers, true).await?;
    let ghost_bytes = body.decode_ghost()?;

    let retained_bytes = state
        .record_upload_bytes
        .clone()
        .try_acquire_many_owned(ghost_bytes.len() as u32)
        .map_err(|_| Problem {
            status: StatusCode::SERVICE_UNAVAILABLE,
            detail: "Service unavailable".to_owned(),
            error_code: None,
        })?;
    let parser_slot = state
        .record_parser_slots
        .clone()
        .try_acquire_owned()
        .map_err(|_| Problem {
            status: StatusCode::SERVICE_UNAVAILABLE,
            detail: "Service unavailable".to_owned(),
            error_code: None,
        })?;
    let (ghost, mut ghost_bytes) = tokio::task::spawn_blocking(move || {
        (zc_core::ghosts::redact_ghost(&ghost_bytes), ghost_bytes)
    })
    .await
    .map_err(|error| Problem::internal(error.into()))?;
    let (ghost, replacement) = submission_ghost_result(ghost)?;
    let checked_at = state
        .database
        .validation_check_timestamp_for_hash(&body.hash)
        .await
        .map_err(Problem::internal)?;
    let snapshot = state
        .database
        .validation_snapshot(&body.hash)
        .await
        .map_err(Problem::internal)?;
    let validator_snapshot = snapshot.clone();
    let manifest = state.config.validation_manifest.clone();
    let steam_id = user.steam_id.map(|id| id.to_string()).unwrap_or_default();
    let canonical_hash = body.hash.clone();
    let game_version = body.game_version.clone();
    let splits = body.splits.clone();
    let speeds = body.speeds.clone();
    let time = f64::from(body.time);
    let (ghost, statistics, report) = tokio::task::spawn_blocking(move || {
        let statistics = record_statistics(&ghost);
        let context = zc_core::ghost_validation::SubmissionContext {
            steam_id: &steam_id,
            canonical_hash: &canonical_hash,
            game_version: &game_version,
            time,
            splits: &splits,
            speeds: &speeds,
        };
        let report = zc_core::ghost_validation::validate(
            &ghost,
            &context,
            validator_snapshot.as_ref().map(|s| &s.blocks),
            manifest.as_ref(),
        );
        (ghost, statistics, report)
    })
    .await
    .map_err(|e| Problem::internal(e.into()))?;
    drop(parser_slot);
    let mut ghost_digest = hex::encode(Sha256::digest(&ghost_bytes));
    let payload_digest=hex::encode(Sha256::digest(serde_json::to_vec(&serde_json::json!({"level":body.level,"hash":body.hash,"workshopId":body.workshop_id,"time":body.time,"splits":body.splits,"speeds":body.speeds,"gameVersion":body.game_version,"modVersion":body.mod_version,"ghostDigest":ghost_digest})).map_err(|e|Problem::internal(e.into()))?));
    // Deduplicate the submitted payload, but validate the bytes we store.
    if let Some(bytes) = replacement {
        ghost_bytes = bytes;
        ghost_digest = hex::encode(Sha256::digest(&ghost_bytes));
    }
    let run_uuid = ghost
        .evidence
        .as_ref()
        .and_then(|e| e.run_uuid.parse::<uuid::Uuid>().ok())
        .map(|id| id.to_string());
    if let Some(run_uuid) = &run_uuid
        && let Some(existing) = state
            .database
            .accepted_run_digest(user.id, run_uuid)
            .await
            .map_err(Problem::internal)?
    {
        if existing != payload_digest {
            return Err(Problem::code(StatusCode::BAD_REQUEST, RECORD_SUBMIT_FAILED));
        }
        return Ok(StatusCode::OK);
    }
    if state.config.validation_enforce && report.status == "fail" {
        return Err(Problem::code(StatusCode::BAD_REQUEST, RECORD_SUBMIT_FAILED));
    }

    let adventure = workshop_id.is_none();
    let level = state
        .database
        .resolve_submission_level(&body.level, &body.hash, adventure)
        .await
        .map_err(Problem::internal)?
        .ok_or_else(|| Problem::code(StatusCode::BAD_REQUEST, LEVEL_NOT_FOUND))?;
    if adventure && !level.adventure {
        return Err(Problem::code(StatusCode::BAD_REQUEST, LEVEL_NOT_FOUND));
    }
    let _upload_slot = state
        .record_upload_slots
        .clone()
        .acquire_owned()
        .await
        .map_err(|_| Problem {
            status: StatusCode::SERVICE_UNAVAILABLE,
            detail: "Service unavailable".into(),
            error_code: None,
        })?;
    let key = format!(
        "{}/{}.bin",
        state.config.object_storage.ghost_folder,
        zc_core::generate_uid()
    );
    state
        .object_storage
        .upload(&key, ghost_bytes, "application/octet-stream")
        .await
        .map_err(|error| {
            tracing::error!(error=%error,"Ghost upload failed before acceptance");
            Problem {
                status: StatusCode::SERVICE_UNAVAILABLE,
                detail: "Ghost storage unavailable; retry submission".into(),
                error_code: None,
            }
        })?;
    drop(_upload_slot);
    drop(retained_bytes);
    let submitted = state
        .database
        .submit_record(RecordSubmission {
            evidence: Some(zc_database::services::ghost_validation::AcceptedEvidence {
                ghost_key: &key,
                ghost_digest: &ghost_digest,
                payload_digest: &payload_digest,
                run_uuid: run_uuid.as_deref(),
                report: &report,
                checked_at,
            }),
            id_user: user.id,
            id_level: level.id,
            time: body.time,
            game_version: &body.game_version,
            mod_version: &body.mod_version,
            splits: &body.splits,
            speeds: &body.speeds,
            statistics: &statistics,
        })
        .await
        .map_err(|error| {
            if error.to_string() == "run UUID payload mismatch" {
                Problem::code(StatusCode::BAD_REQUEST, RECORD_SUBMIT_FAILED)
            } else {
                Problem::internal(error)
            }
        })?;
    if submitted.id_record <= 0 {
        return Err(Problem::code(StatusCode::BAD_REQUEST, RECORD_SUBMIT_FAILED));
    }

    let workshop_scan_claimed = match workshop_id {
        Some(workshop_id) => state
            .database
            .claim_missing_level_metadata_request(level.id, workshop_id, &body.level)
            .await
            .map_err(Problem::internal)?,
        None => false,
    };
    schedule_record_followups(
        state,
        level.id,
        user.id,
        submitted,
        workshop_id,
        workshop_scan_claimed,
    );
    Ok(StatusCode::OK)
}

fn schedule_record_followups(
    state: Arc<AppState>,
    id_level: i32,
    id_user: i32,
    submitted: RecordSubmissionResult,
    workshop_id: Option<i64>,
    workshop_scan_claimed: bool,
) {
    tokio::spawn(async move {
        if submitted.personal_best_changed {
            match state
                .queue
                .enqueue(
                    TaskIdentifier::UpdateLevelScore,
                    serde_json::json!({"idLevel": id_level, "idUser": id_user}),
                    JobLane::Fast,
                    None,
                )
                .await
            {
                Ok(_) => {
                    if let Err(error) = state
                        .queue
                        .enqueue(
                            TaskIdentifier::UpdateLevelContributions,
                            serde_json::json!({
                                "idLevel": id_level,
                                "idUser": id_user,
                                "projectionToken": submitted.id_record.to_string(),
                                "deferCount": 0,
                            }),
                            JobLane::Fast,
                            None,
                        )
                        .await
                    {
                        tracing::error!(id_level, id_user, id_record = submitted.id_record, error = %error, "Fast contribution enqueue failed");
                    }
                }
                Err(error) => {
                    tracing::error!(id_level, id_user, id_record = submitted.id_record, error = %error, "Level score enqueue failed");
                }
            }
        }
        for world_record_user_id in submitted.world_record_user_ids {
            if let Err(error) = state
                .queue
                .enqueue(
                    TaskIdentifier::UpdatePlayerScore,
                    serde_json::json!({"idUser": world_record_user_id}),
                    JobLane::Fast,
                    Some(&format!("update-player-score:{world_record_user_id}")),
                )
                .await
            {
                tracing::error!(
                    id_user = world_record_user_id,
                    error = %error,
                    "World-record count enqueue failed"
                );
            }
        }
        if workshop_scan_claimed
            && let Some(workshop_id) = workshop_id
            && let Err(error) = state
                .queue
                .enqueue(
                    TaskIdentifier::ScanWorkshopItem,
                    serde_json::json!({"workshopId": workshop_id.to_string()}),
                    JobLane::Bulk,
                    Some(&format!("scanWorkshopItem:{workshop_id}")),
                )
                .await
        {
            tracing::error!(workshop_id, error = %error, "Workshop scan enqueue failed");
        }
    });
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct JobBody {
    task: String,
    options: serde_json::Value,
}

#[utoipa::path(post, path = "/job/trigger", request_body = JobBody, responses((status = 200), (status = 400), (status = 401)))]
pub async fn trigger_job(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<JobBody>,
) -> ApiResult<StatusCode> {
    auth::service_token(&headers, &state.config.trigger_job_token)?;
    let task = TaskIdentifier::parse(&body.task)
        .filter(|task| task.compatible() && task.validate_external_payload(&body.options))
        // Reopening failures requires the administrator route, not the jobs service token.
        .filter(|task| {
            !(*task == TaskIdentifier::AuditRecordGhosts
                && body.options["recoverTimingFailures"].as_bool() == Some(true))
        })
        .ok_or_else(|| Problem::code(StatusCode::BAD_REQUEST, INVALID_REQUEST))?;
    state
        .queue
        .enqueue(task, body.options, JobLane::Bulk, None)
        .await
        .map_err(Problem::internal)?;
    Ok(StatusCode::OK)
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct SteamNameBody {
    name: String,
}

#[utoipa::path(post, path = "/user/updateSteamName", request_body = SteamNameBody, responses((status = 200), (status = 400), (status = 401)))]
pub async fn update_steam_name(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(_body): Json<SteamNameBody>,
) -> ApiResult<StatusCode> {
    let _ = _body.name;
    authenticated_user(&state, &headers, true).await?;
    Ok(StatusCode::OK)
}

fn reported_colour(body: &serde_json::Value) -> Option<String> {
    let colour = body.get("Colour")?.as_str()?;
    (colour.len() == 8 && colour.bytes().all(|byte| byte.is_ascii_hexdigit()))
        .then(|| colour.to_ascii_lowercase())
}

/// Missing or invalid colours leave the stored value unchanged.
#[utoipa::path(post, path = "/user/updateColour", request_body(content = Object, example = json!({"Colour": "3366cc80"})), responses((status = 200), (status = 400), (status = 401)))]
pub async fn update_colour(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<serde_json::Value>,
) -> ApiResult<StatusCode> {
    let user = authenticated_user(&state, &headers, true).await?;
    if let Some(colour) = reported_colour(&body) {
        state
            .database
            .update_user_colour(user.id, &colour)
            .await
            .map_err(Problem::internal)?;
    }
    Ok(StatusCode::OK)
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "PascalCase")]
pub struct DiscordIdBody {
    id: String,
}

#[utoipa::path(post, path = "/user/updateDiscordId", request_body = DiscordIdBody, responses((status = 200), (status = 400), (status = 401)))]
pub async fn update_discord_id(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<DiscordIdBody>,
) -> ApiResult<StatusCode> {
    let claims = auth::user(&headers, &state, false).await?;
    let steam_id = claims
        .steamid
        .parse()
        .map_err(|_| Problem::code(StatusCode::UNAUTHORIZED, AUTH_USER_NOT_FOUND))?;
    let _ = state
        .database
        .get_user(steam_id)
        .await
        .map_err(Problem::internal)?
        .filter(|user| !user.banned)
        .ok_or_else(|| Problem::code(StatusCode::UNAUTHORIZED, AUTH_USER_NOT_FOUND))?;
    if body.id.is_empty() {
        return Ok(StatusCode::OK);
    }
    if body.id != "-1" {
        return Err(Problem {
            status: StatusCode::BAD_REQUEST,
            detail: "Positive Discord IDs require OAuth or one-time code verification.".to_owned(),
            error_code: Some("discord_ownership_required".into()),
        });
    }
    state
        .database
        .update_discord_id(steam_id, Some(-1))
        .await
        .map_err(Problem::internal)?;
    Ok(StatusCode::OK)
}

#[derive(Serialize, utoipa::ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct DiscordLinkCodeBody {
    code: String,
    expires_at: String,
}

#[utoipa::path(post, path = "/user/discord/link-code", responses((status = 200, body = DiscordLinkCodeBody), (status = 400), (status = 401)))]
pub async fn create_discord_link_code(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> ApiResult<Json<DiscordLinkCodeBody>> {
    let user = authenticated_user(&state, &headers, false).await?;
    let mut last_error = None;
    for _ in 0..5 {
        let code = zc_core::discord::random_link_code();
        let code_hash = state
            .config
            .jwt
            .discord_link_hash("code", &code)
            .map_err(Problem::internal)?;
        match state
            .database
            .create_discord_link_code(user.id, &code_hash)
            .await
        {
            Ok(expires_at) => return Ok(Json(DiscordLinkCodeBody { code, expires_at })),
            Err(error) => last_error = Some(error),
        }
    }
    Err(Problem::internal(last_error.unwrap_or_else(|| {
        anyhow::anyhow!("Unable to generate Discord link code")
    })))
}

#[utoipa::path(delete, path = "/user/discord", responses((status = 204), (status = 400), (status = 401)))]
pub async fn unlink_discord(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> ApiResult<StatusCode> {
    let claims = auth::user(&headers, &state, false).await?;
    let steam_id = claims
        .steamid
        .parse()
        .map_err(|_| Problem::code(StatusCode::UNAUTHORIZED, AUTH_USER_NOT_FOUND))?;
    state
        .database
        .unlink_discord_by_steam_id(steam_id)
        .await
        .map_err(Problem::internal)?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct RedeemDiscordLinkBody {
    code: String,
    discord_id: String,
}

#[derive(Serialize, utoipa::ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct DiscordLinkedBody {
    status: &'static str,
    id_user: i32,
    steam_id: Option<String>,
}

#[derive(Serialize, utoipa::ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct DiscordUnlinkedBody {
    id_user: i32,
    discord_id: Option<String>,
}

#[utoipa::path(post, path = "/discord-bot/link/redeem", request_body = RedeemDiscordLinkBody, responses((status = 200, body = DiscordLinkedBody), (status = 400), (status = 401), (status = 409)))]
pub async fn redeem_discord_link_code(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<RedeemDiscordLinkBody>,
) -> ApiResult<Json<DiscordLinkedBody>> {
    require_discord_bot(&state, &headers)?;
    if body.code.len() != 8 || !body.code.bytes().all(|byte| byte.is_ascii_digit()) {
        return Err(named_problem(
            StatusCode::BAD_REQUEST,
            "Invalid request",
            "invalid",
        ));
    }
    let discord_id = parse_snowflake(&body.discord_id)?;
    let code_hash = state
        .config
        .jwt
        .discord_link_hash("code", &body.code)
        .map_err(Problem::internal)?;
    let result = state
        .database
        .consume_discord_link_code(&code_hash, discord_id)
        .await
        .map_err(Problem::internal)?;
    match result.status {
        DiscordLinkStatus::Linked => Ok(Json(DiscordLinkedBody {
            status: "linked",
            id_user: result.id_user.expect("linked result has user"),
            steam_id: result.steam_id.map(|value| value.to_string()),
        })),
        DiscordLinkStatus::Conflict => {
            Err(named_problem(StatusCode::CONFLICT, "Conflict", "conflict"))
        }
        DiscordLinkStatus::Expired => Err(named_problem(
            StatusCode::BAD_REQUEST,
            "Invalid request",
            "expired",
        )),
        DiscordLinkStatus::Invalid => Err(named_problem(
            StatusCode::BAD_REQUEST,
            "Invalid request",
            "invalid",
        )),
        DiscordLinkStatus::Consumed => Err(named_problem(
            StatusCode::BAD_REQUEST,
            "Invalid request",
            "consumed",
        )),
    }
}

#[utoipa::path(delete, path = "/discord-bot/users/{discord_id}/link", params(("discord_id" = String, Path)), responses((status = 200, body = DiscordUnlinkedBody), (status = 401)))]
pub async fn unlink_discord_bot_user(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(discord_id): Path<String>,
) -> ApiResult<Json<Option<DiscordUnlinkedBody>>> {
    require_discord_bot(&state, &headers)?;
    let unlinked = state
        .database
        .unlink_discord_by_discord_id(parse_snowflake(&discord_id)?)
        .await
        .map_err(Problem::internal)?;
    Ok(Json(unlinked.map(|user| DiscordUnlinkedBody {
        id_user: user.id_user,
        discord_id: user.discord_id.map(|value| value.to_string()),
    })))
}

#[utoipa::path(get, path = "/discord-bot/users/{discord_id}", params(("discord_id" = String, Path)), responses((status = 200), (status = 401)))]
pub async fn get_discord_bot_user(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(discord_id): Path<String>,
) -> ApiResult<Json<zc_database::services::discord::DiscordUserState>> {
    require_discord_bot(&state, &headers)?;
    Ok(Json(
        state
            .database
            .discord_user_state(parse_snowflake(&discord_id)?)
            .await
            .map_err(Problem::internal)?,
    ))
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct DiscordPreferenceBody {
    ping_on_world_record_loss: bool,
}

#[utoipa::path(patch, path = "/discord-bot/users/{discord_id}/preferences", params(("discord_id" = String, Path)), request_body = DiscordPreferenceBody, responses((status = 200), (status = 401)))]
pub async fn update_discord_bot_preferences(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(discord_id): Path<String>,
    Json(body): Json<DiscordPreferenceBody>,
) -> ApiResult<Json<zc_database::services::discord::DiscordUserPreference>> {
    require_discord_bot(&state, &headers)?;
    Ok(Json(
        state
            .database
            .set_discord_user_preference(
                parse_snowflake(&discord_id)?,
                body.ping_on_world_record_loss,
            )
            .await
            .map_err(Problem::internal)?,
    ))
}

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct DiscordWatchBody {
    kind: String,
    target_id: String,
}

#[utoipa::path(post, path = "/discord-bot/users/{discord_id}/watches", params(("discord_id" = String, Path)), request_body = DiscordWatchBody, responses((status = 200), (status = 400), (status = 401)))]
pub async fn add_discord_bot_watch(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(discord_id): Path<String>,
    Json(body): Json<DiscordWatchBody>,
) -> ApiResult<Json<zc_database::services::discord::DiscordWatch>> {
    require_discord_bot(&state, &headers)?;
    let target_id = body.target_id.trim();
    if !valid_discord_watch_kind(&body.kind) || target_id.is_empty() || target_id.len() > 128 {
        return Err(named_problem(
            StatusCode::BAD_REQUEST,
            "Invalid request",
            "invalid",
        ));
    }
    Ok(Json(
        state
            .database
            .add_discord_watch(parse_snowflake(&discord_id)?, &body.kind, target_id)
            .await
            .map_err(Problem::internal)?,
    ))
}

#[utoipa::path(delete, path = "/discord-bot/users/{discord_id}/watches/{watch_id}", params(("discord_id" = String, Path), ("watch_id" = String, Path)), responses((status = 200), (status = 400), (status = 401)))]
pub async fn remove_discord_bot_watch(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path((discord_id, watch_id)): Path<(String, String)>,
) -> ApiResult<Json<Option<zc_database::services::discord::DiscordWatch>>> {
    require_discord_bot(&state, &headers)?;
    Ok(Json(
        state
            .database
            .remove_discord_watch(
                parse_snowflake(&discord_id)?,
                parse_positive_bigint(&watch_id)?,
            )
            .await
            .map_err(Problem::internal)?,
    ))
}

fn require_discord_bot(state: &AppState, headers: &HeaderMap) -> ApiResult<()> {
    auth::service_token(headers, &state.config.discord_bot_api_token).map_err(|_| {
        named_problem(
            StatusCode::UNAUTHORIZED,
            "Not authenticated",
            "invalid_bot_token",
        )
    })
}

fn parse_snowflake(value: &str) -> ApiResult<i64> {
    if value.is_empty() || value.len() > 20 || !value.bytes().all(|byte| byte.is_ascii_digit()) {
        return Err(named_problem(
            StatusCode::BAD_REQUEST,
            "Invalid request",
            "invalid",
        ));
    }
    value
        .parse()
        .map_err(|_| named_problem(StatusCode::BAD_REQUEST, "Invalid request", "invalid"))
}

fn parse_positive_bigint(value: &str) -> ApiResult<i64> {
    value
        .parse()
        .ok()
        .filter(|value| *value > 0)
        .ok_or_else(|| named_problem(StatusCode::BAD_REQUEST, "Invalid request", "invalid"))
}

fn valid_discord_watch_kind(value: &str) -> bool {
    matches!(value, "player" | "level" | "author" | "tournament")
}

fn named_problem(status: StatusCode, detail: &str, code: &str) -> Problem {
    Problem {
        status,
        detail: detail.to_owned(),
        error_code: Some(code.into()),
    }
}

#[utoipa::path(post, path = "/auth/web/refresh", responses((status = 200), (status = 400), (status = 401), (status = 404)))]
pub async fn refresh_web_session(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> ApiResult<impl IntoResponse> {
    let cookie = headers
        .get(header::COOKIE)
        .and_then(|value| value.to_str().ok());
    let refresh = zc_core::cookies::get_cookie(cookie, zc_core::cookies::REFRESH_TOKEN)
        .ok_or_else(|| Problem::code(StatusCode::BAD_REQUEST, 14))?;
    let steam_text = zc_core::cookies::get_cookie(cookie, zc_core::cookies::STEAM_ID)
        .ok_or_else(|| Problem::code(StatusCode::BAD_REQUEST, 14))?;
    let steam_id = steam_text
        .parse()
        .map_err(|_| Problem::code(StatusCode::NOT_FOUND, AUTH_USER_NOT_FOUND))?;
    let user = state
        .database
        .get_user(steam_id)
        .await
        .map_err(Problem::internal)?
        .ok_or_else(|| Problem::code(StatusCode::NOT_FOUND, AUTH_USER_NOT_FOUND))?;
    if user.banned {
        return Err(Problem::code(StatusCode::UNAUTHORIZED, 15));
    }
    let pair = state
        .config
        .jwt
        .issue(Provider::Steam, &steam_text, None)
        .map_err(Problem::internal)?;
    let rotated = state
        .database
        .rotate_auth(
            &refresh,
            zc_database::services::AuthRecord {
                id_user: user.id,
                access_token: &pair.access_token,
                access_token_expiry: pair.access_token_expiry,
                refresh_token: &pair.refresh_token,
                refresh_token_expiry: pair.refresh_token_expiry,
                provider: "steam",
            },
        )
        .await
        .map_err(Problem::internal)?;
    if !rotated {
        return Err(Problem::code(StatusCode::UNAUTHORIZED, 15));
    }
    let mut response = StatusCode::OK.into_response();
    for cookie in session_cookies(&state, &pair, &steam_text)? {
        response.headers_mut().append(
            header::SET_COOKIE,
            HeaderValue::from_str(&cookie).map_err(|error| Problem::internal(error.into()))?,
        );
    }
    Ok(response)
}

async fn authenticated_user(
    state: &AppState,
    headers: &HeaderMap,
    gtr_only: bool,
) -> ApiResult<zc_database::services::UserAccount> {
    let claims = auth::user(headers, state, gtr_only).await?;
    active_account(state, &claims.steamid).await
}

async fn active_account(
    state: &AppState,
    steam_id: &str,
) -> ApiResult<zc_database::services::UserAccount> {
    let steam_id = steam_id
        .parse()
        .map_err(|_| Problem::code(StatusCode::UNAUTHORIZED, AUTH_USER_NOT_FOUND))?;
    state
        .database
        .get_user(steam_id)
        .await
        .map_err(Problem::internal)?
        .filter(|user| !user.banned)
        .ok_or_else(|| Problem::code(StatusCode::UNAUTHORIZED, AUTH_USER_NOT_FOUND))
}

fn valid_xxh128(value: &str) -> bool {
    value.len() == 32
        && value
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'A'..=b'F').contains(&byte))
}
fn positive_i64(value: &str) -> Option<i64> {
    if value.starts_with('0') {
        None
    } else {
        value.parse().ok().filter(|value| *value > 0)
    }
}

fn session_cookies(
    state: &AppState,
    pair: &zc_core::jwt::TokenPair,
    steam_id: &str,
) -> ApiResult<Vec<String>> {
    let now = i64::try_from(
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|error| Problem::internal(error.into()))?
            .as_secs(),
    )
    .map_err(|error| Problem::internal(error.into()))?;
    let local = state.config.backend_url.contains("localhost")
        || state.config.backend_url.contains("127.0.0.1");
    let domain = if local {
        String::new()
    } else {
        let parsed = url::Url::parse(&state.config.frontend_url)
            .map_err(|error| Problem::internal(error.into()))?;
        let host = parsed
            .host_str()
            .ok_or_else(|| Problem::internal(anyhow::anyhow!("FRONTEND_URL has no hostname")))?;
        format!("Domain=.{host}; ")
    };
    let secure = if local { "" } else { "Secure; " };
    let access_age = (pair.access_token_expiry - now).max(0);
    let refresh_age = (pair.refresh_token_expiry - now).max(0);
    Ok(vec![
        format!(
            "{}={}; Path=/; Max-Age={access_age}; {domain}SameSite=Lax; {secure}HttpOnly",
            zc_core::cookies::ACCESS_TOKEN,
            pair.access_token
        ),
        format!(
            "{}={}; Path=/; Max-Age={refresh_age}; {domain}SameSite=Lax; {secure}HttpOnly",
            zc_core::cookies::REFRESH_TOKEN,
            pair.refresh_token
        ),
        format!(
            "{}={steam_id}; Path=/; Max-Age={refresh_age}; {domain}SameSite=Lax; {secure}",
            zc_core::cookies::STEAM_ID
        ),
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn login_remains_compatible_with_gtr_1_1_0_and_newer() {
        use std::time::{Duration, SystemTime, UNIX_EPOCH};

        // GTR 1.1.0 (f5f3afa) reads these four fields and ignores additions.
        // Keep this wire contract independent of the server's TokenBody.
        #[derive(Deserialize)]
        #[serde(rename_all = "PascalCase")]
        struct LegacyLogin {
            access_token: String,
            access_token_expiry: i64,
            refresh_token: String,
            refresh_token_expiry: i64,
        }

        let issuer = zc_core::jwt::JwtIssuer::new(
            "fake-unit-test-secret-at-least-32-bytes",
            "fixture",
            "fixture",
            Duration::from_secs(600),
            Duration::from_secs(1200),
        )
        .unwrap();
        let pair = issuer.issue(Provider::Gtr, "42", None).unwrap();
        let response = serde_json::to_value(LoginResponse {
            tokens: token_body(pair),
            colour: "00abcd80".into(),
        })
        .unwrap();
        let legacy: LegacyLogin = serde_json::from_value(response.clone()).unwrap();
        assert_eq!(issuer.verify(&legacy.access_token).unwrap().steamid, "42");
        assert!(!legacy.refresh_token.trim().is_empty());
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
        assert!(legacy.access_token_expiry > now.as_secs() as i64);
        assert!(legacy.refresh_token_expiry > legacy.access_token_expiry);
        // DateTimeOffset.FromUnixTimeSeconds rejects milliseconds and larger values.
        assert!(legacy.refresh_token_expiry <= 253_402_300_799);

        // GTR 1.11.0 also reads the stored RGBA colour from the same response.
        assert_eq!(response["Colour"], "00abcd80");
    }

    #[test]
    fn player_colour_preserves_alpha_and_ignores_invalid_values() {
        use serde_json::json;
        for (input, expected) in [("00AbCD00", "00abcd00"), ("ffffffff", "ffffffff")] {
            assert_eq!(
                reported_colour(&json!({"Colour": input})).as_deref(),
                Some(expected)
            );
        }
        for body in [
            json!({}),
            json!(null),
            json!({"Colour": null}),
            json!({"Colour": 12345678}),
            json!({"Colour": "#11223344"}),
            json!({"Colour": "123456"}),
            json!({"Colour": "g0000000"}),
            json!({"Colour": "000000000"}),
        ] {
            assert_eq!(reported_colour(&body), None);
        }
    }

    fn record_body() -> RecordSubmissionBody {
        serde_json::from_value(serde_json::json!({
            "Level":"level", "Hash":"0123456789ABCDEF0123456789ABCDEF", "Time":42.0,
            "Splits":[1.0], "Speeds":[2.0], "GhostData":"AAAA", "GameVersion":"1", "ModVersion":"2"
        }))
        .unwrap()
    }

    #[test]
    fn identifies_each_record_parameter_failure_without_changing_acceptance() {
        use zc_core::ghosts::MAX_GHOST_COMPRESSED_BYTES;
        type ParameterMutation = fn(&mut RecordSubmissionBody);
        let cases: &[(&str, ParameterMutation)] = &[
            ("Level.empty", |body| body.level.clear()),
            ("Hash.invalid", |body| body.hash = "bad".into()),
            ("Time.invalid", |body| body.time = 0.0),
            ("Time.invalid", |body| body.time = -1.0),
            ("Time.invalid", |body| body.time = f32::INFINITY),
            ("Splits.non_finite", |body| body.splits = vec![f32::NAN]),
            ("Speeds.non_finite", |body| {
                body.speeds = vec![f32::INFINITY]
            }),
            ("GhostData.empty", |body| body.ghost_data.clear()),
            ("GhostData.invalid_base64_length", |body| {
                body.ghost_data = "A".into()
            }),
            ("GameVersion.empty", |body| body.game_version.clear()),
            ("ModVersion.empty", |body| body.mod_version.clear()),
        ];
        for (reason, mutate) in cases {
            let mut body = record_body();
            mutate(&mut body);
            assert_eq!(body.parameter_errors(true, Some(3)), vec![*reason]);
        }
        let body = record_body();
        assert!(body.parameter_errors(true, Some(3)).is_empty());
        assert_eq!(
            body.parameter_errors(false, Some(3)),
            vec!["WorkshopId.invalid"]
        );
        for size in [None, Some(MAX_GHOST_COMPRESSED_BYTES + 1)] {
            assert_eq!(
                body.parameter_errors(true, size),
                vec!["GhostData.compressed_size_limit"]
            );
        }
        assert!(
            body.parameter_errors(true, Some(MAX_GHOST_COMPRESSED_BYTES))
                .is_empty()
        );
        assert!(ensure_submission_ghost_size(MAX_GHOST_COMPRESSED_BYTES).is_ok());
        assert_eq!(
            ensure_submission_ghost_size(MAX_GHOST_COMPRESSED_BYTES + 1)
                .unwrap_err()
                .error_code,
            Some(crate::problem::RECORD_SUBMIT_MISSING_PARAMS.into())
        );
        let mut body = record_body();
        body.level.clear();
        body.hash.clear();
        body.time = 0.0;
        assert_eq!(
            body.parameter_errors(true, Some(3)),
            vec!["Level.empty", "Hash.invalid", "Time.invalid"]
        );
    }

    #[test]
    fn validates_existing_v1_hash_and_workshop_contracts() {
        assert!(valid_xxh128("0123456789ABCDEF0123456789ABCDEF"));
        assert!(!valid_xxh128("0123456789abcdef0123456789abcdef"));
        assert_eq!(positive_i64("9223372036854775807"), Some(i64::MAX));
        assert_eq!(positive_i64("0"), None);
        assert_eq!(positive_i64("01"), None);
    }

    #[test]
    fn validates_discord_snowflakes_for_bigint_storage() {
        assert_eq!(
            parse_snowflake("123456789012345678").unwrap(),
            123_456_789_012_345_678
        );
        assert!(parse_snowflake("").is_err());
        assert!(parse_snowflake("discord").is_err());
        assert!(parse_snowflake("99999999999999999999").is_err());
        assert!(valid_discord_watch_kind("tournament"));
        assert!(!valid_discord_watch_kind("unknown"));
        assert_eq!(parse_positive_bigint("1").unwrap(), 1);
        assert!(parse_positive_bigint("0").is_err());
    }
}
