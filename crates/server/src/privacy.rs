use crate::{AppState, ghost_validation_routes::administrator, problem::Problem};
use axum::{
    Json,
    extract::State,
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response},
};
use std::sync::Arc;

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Request {
    steam_id: String,
    action: String,
    verified_discord_id: Option<String>,
}

pub async fn handle(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<Request>,
) -> Result<Response, Problem> {
    let actor = administrator(&state, &headers).await?;
    let invalid = || Problem {
        status: StatusCode::BAD_REQUEST,
        detail: "Invalid privacy request".into(),
        error_code: None,
    };
    let parse = |raw: &str| {
        raw.parse::<i64>()
            .ok()
            .filter(|id| *id > 0)
            .ok_or_else(invalid)
    };
    let steam = parse(&body.steam_id)?;
    if !matches!(
        body.action.as_str(),
        "lookup" | "erase" | "suppress" | "release"
    ) {
        return Err(invalid());
    }
    let discord = body.verified_discord_id.as_deref().map(parse).transpose()?;
    let data = state
        .database
        .privacy_action(steam, actor, &body.action, discord)
        .await
        .map_err(Problem::internal)?;
    Ok(([(header::CACHE_CONTROL, "private, no-store")], Json(data)).into_response())
}

/// GTR already fetched the persona during ticket authentication. Browser
/// callbacks only need a lookup for an erased, unsuppressed name.
pub async fn restore_login_name(
    state: &AppState,
    user: &zc_database::services::UserAccount,
    verified: Option<String>,
) {
    let Some(id) = user.steam_id else { return };
    if user.steam_name.as_deref() != Some(format!("Player #{}", user.id).as_str()) {
        return;
    }
    let name = match verified {
        Some(name) => name,
        None => {
            let Some(steam) = state.config.steam.as_ref() else {
                return;
            };
            if !matches!(state.database.can_restore_name(user.id).await, Ok(true)) {
                return;
            }
            let Ok(info) = steam.user(&id.to_string()).await else {
                return;
            };
            info.personaname
        }
    };
    if state.database.restore_player_name(id, &name).await.is_err() {
        tracing::warn!("Could not restore player name after sign-in");
    }
}
