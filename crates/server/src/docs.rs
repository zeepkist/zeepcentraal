use axum::{
    Json,
    http::StatusCode,
    response::{Html, IntoResponse},
};
use serde_json::json;
use utoipa::OpenApi;

#[derive(OpenApi)]
#[openapi(
    paths(
        crate::routes::health,
        crate::routes::ready,
        crate::lobby::snapshot,
        crate::streamkist::stats,
        crate::streamkist::discovery,
        crate::streamkist::live,
        crate::lobby::events,
        crate::routes::add_favourite,
        crate::routes::remove_favourite,
        crate::routes::submit_vote,
        crate::super_league::get_contests,
        crate::super_league::get_vote,
        crate::super_league::get_vote_results,
        crate::super_league::post_vote,
        crate::super_league::get_submission_overview,
        crate::super_league::get_submission,
        crate::super_league::post_submission,
        crate::super_league::delete_submission,
        crate::super_league::get_submission_status,
        crate::routes::request_level,
        crate::routes::submit_record,
        crate::routes::trigger_job,
        crate::kofi::webhook,
        crate::routes::update_colour,
        crate::routes::update_steam_name,
        crate::routes::update_discord_id,
        crate::routes::create_discord_link_code,
        crate::routes::unlink_discord,
        crate::routes::redeem_discord_link_code,
        crate::routes::unlink_discord_bot_user,
        crate::routes::get_discord_bot_user,
        crate::routes::update_discord_bot_preferences,
        crate::routes::add_discord_bot_watch,
        crate::routes::remove_discord_bot_watch,
        crate::discord_runtime_routes::match_watches,
        crate::discord_runtime_routes::activity_events,
        crate::discord_runtime_routes::flush_rank_batches,
        crate::discord_runtime_routes::users_lookup,
        crate::discord_runtime_routes::current_tournaments,
        crate::discord_runtime_routes::tournament_standings,
        crate::discord_runtime_routes::profile,
        crate::discord_runtime_routes::level_lookup,
        crate::discord_runtime_routes::level_search,
        crate::discord_runtime_routes::level_standings,
        crate::discord_runtime_routes::random_level,
        crate::discord_runtime_routes::user_statistics,
        crate::discord_runtime_routes::playlist,
        crate::discord_runtime_routes::recommended_playlist,
        crate::discord_runtime_routes::update_watch_delivery,
        crate::discord_runtime_routes::get_worker_cursor,
        crate::discord_runtime_routes::advance_worker_cursor,
        crate::discord_runtime_routes::enabled_guild_feeds,
        crate::discord_runtime_routes::guild_state,
        crate::discord_runtime_routes::set_linked_role,
        crate::discord_runtime_routes::set_guild_feed,
        crate::discord_runtime_routes::advance_guild_feed,
        crate::discord_runtime_routes::set_guild_digest,
        crate::discord_runtime_routes::events,
        crate::discord_runtime_routes::delivery_operation,
        crate::discord_runtime_routes::set_delivery,
        crate::discord_runtime_routes::get_delivery,
        crate::discord_runtime_routes::set_tournament_message,
        crate::routes::refresh_web_session,
        crate::browser_auth::discord_link_redirect,
        crate::browser_auth::discord_redirect,
        crate::browser_auth::discord_callback,
        crate::browser_auth::steam_redirect,
        crate::browser_auth::steam_callback,
        crate::routes::login_gtr,
        crate::routes::refresh_gtr_session,
        crate::turnstile::verify
    ),
    info(title = "ZeepCentraal API V3", version = "0.1.0")
)]
pub struct ApiDoc;

pub async fn page() -> Html<String> {
    Html(scalar_api_reference::scalar_html(
        &json!({"url":"/openapi/json", "agent":{"disabled":true}}),
        Some("/openapi/scalar.js"),
    ))
}

pub async fn schema() -> Json<utoipa::openapi::OpenApi> {
    Json(ApiDoc::openapi())
}

pub async fn scalar_asset() -> impl IntoResponse {
    match scalar_api_reference::get_asset_with_mime("scalar.js") {
        Some((mime, content)) => ([("content-type", mime)], content).into_response(),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scalar_and_openapi_are_embedded() {
        let schema = serde_json::to_value(ApiDoc::openapi()).unwrap();
        assert_eq!(schema["paths"].as_object().unwrap().len(), 66);
        let colour = &schema["paths"]["/user/updateColour"]["post"];
        assert!(colour["requestBody"].is_object());
        assert!(colour["responses"]["200"].is_object());
        for path in ["/streamkist/discovery", "/streamkist/live"] {
            assert!(schema["paths"][path]["get"]["responses"]["200"].is_object());
        }
        assert!(schema["paths"]["/discord-bot/events"]["get"]["responses"]["200"].is_object());
        assert!(schema["paths"]["/discord-bot/guilds/{guild_id}/deliveries/{source_event_id}/claim"]["post"]["requestBody"].is_object());
        assert!(schema["paths"]["/streamkist/stats"]["get"]["responses"]["200"].is_object());
        let stats = &schema["components"]["schemas"]["StreamkistStats"];
        assert_eq!(stats["properties"].as_object().unwrap().len(), 5);
        for field in [
            "streams",
            "streamers",
            "categories",
            "guilds",
            "peakViewers",
        ] {
            assert_eq!(stats["properties"][field]["type"], "integer");
        }
        assert!(schema["paths"]["/super-league/submission-overview"]["get"].is_object());
        assert!(
            schema["paths"]["/discord-bot/rank-batches/flush"]["post"]["responses"]["200"]
                .is_object()
        );
        assert!(
            schema["paths"]["/discord-bot/rank-batches/flush"]["post"]["requestBody"].is_null()
        );
        assert!(schema["paths"]["/discord-bot/users/lookup"]["post"].is_object());
        assert!(schema["paths"]["/kofi/webhook"]["post"]["requestBody"]["content"]["application/x-www-form-urlencoded"].is_object());
        assert!(schema["paths"]["/super-league/vote"]["get"].is_object());
        assert!(schema["paths"]["/super-league/vote"]["post"].is_object());
        assert!(schema["paths"]["/super-league/vote-results"]["get"].is_object());
        assert!(
            schema["components"]["schemas"]["VoteResultCategory"]["properties"]["uniqueVoters"]
                .is_object()
        );
        assert_eq!(
            schema["paths"]["/super-league/vote-results"]["get"]["parameters"][0]["required"],
            true
        );
        assert!(schema["paths"]["/healthz"]["get"].is_object());
        assert!(schema["paths"]["/readyz"]["get"]["responses"]["200"].is_object());
        assert!(schema["paths"]["/readyz"]["get"]["responses"]["503"].is_object());
        assert!(schema.to_string().find("graphql").is_none());
        let (mime, asset) = scalar_api_reference::get_asset_with_mime("scalar.js").unwrap();
        assert_eq!(mime, "application/javascript");
        assert!(asset.len() > 100_000);
    }
}
