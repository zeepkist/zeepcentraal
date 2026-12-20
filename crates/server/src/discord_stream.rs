use super::*;
use anyhow::{Context, Result};
use axum::response::{
    IntoResponse,
    sse::{Event, KeepAlive, Sse},
};
use serde_json::json;
use std::time::Duration;
use tokio::sync::mpsc;
use tokio_postgres::{AsyncMessage, NoTls};
use tokio_stream::wrappers::ReceiverStream;

#[derive(Deserialize, utoipa::ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct DeliveryOperation {
    kind: String,
    channel_id: String,
    token: Option<String>,
    message_id: Option<String>,
    last_error: Option<String>,
}

#[utoipa::path(post,path="/discord-bot/guilds/{guild_id}/deliveries/{source_event_id}/claim", params(("guild_id"=String,Path),("source_event_id"=String,Path)),request_body=DeliveryOperation,responses((status=200),(status=400),(status=401)))]
pub async fn delivery_operation(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path((guild, event)): Path<(String, String)>,
    Json(body): Json<DeliveryOperation>,
) -> ApiResult<Json<Value>> {
    authorize(&state, &headers)?;
    let (guild, event, channel) = (
        snowflake(&guild)?,
        positive(&event)?,
        snowflake(&body.channel_id)?,
    );
    if !matches!(body.kind.as_str(), "rank" | "world_record" | "workshop")
        || body.last_error.as_ref().is_some_and(|e| e.len() > 1000)
    {
        return Err(invalid());
    }
    let value = match body.token {
        None if body.message_id.is_none() && body.last_error.is_none() => {
            state
                .database
                .claim_discord_delivery(guild, event, &body.kind, channel)
                .await
        }
        Some(token) if body.message_id.is_some() != body.last_error.is_some() => {
            state
                .database
                .finish_discord_delivery(
                    guild,
                    event,
                    &body.kind,
                    channel,
                    &token,
                    body.message_id.as_deref().map(snowflake).transpose()?,
                    body.last_error.as_deref(),
                )
                .await
        }
        _ => return Err(invalid()),
    };
    Ok(Json(value.map_err(Problem::internal)?))
}

type Sender = mpsc::Sender<Result<Event, std::convert::Infallible>>;

#[utoipa::path(get,path="/discord-bot/events",responses((status=200,content_type="text/event-stream"),(status=401)))]
pub async fn events(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    shutdown: Option<axum::Extension<tokio::sync::watch::Receiver<bool>>>,
) -> ApiResult<impl IntoResponse> {
    authorize(&state, &headers)?;
    let (tx, rx) = mpsc::channel(8);
    tokio::spawn(async move {
        let stopping = async {
            match shutdown {
                Some(axum::Extension(rx)) => crate::wait_for_shutdown(rx).await,
                None => std::future::pending().await,
            }
        };
        tokio::select! {
            _ = tx.closed() => {},
            _ = stopping => {},
            result = serve(&state, &tx) => {
                if let Err(error) = result {
                    tracing::warn!(%error, "Discord stream ended");
                }
            }
        }
    });
    Ok((
        [("cache-control", "no-store"), ("x-accel-buffering", "no")],
        Sse::new(ReceiverStream::new(rx)).keep_alive(
            KeepAlive::new()
                .interval(Duration::from_secs(15))
                .text("heartbeat"),
        ),
    ))
}

fn send(tx: &Sender, frame: Value) -> Result<()> {
    tx.try_send(Ok(Event::default().json_data(frame)?))
        .map_err(|_| anyhow::anyhow!("Discord subscriber disconnected or lagged"))
}

// One active bot owns the timers. Losing this session releases the advisory
// lock and closes SSE so another replica can take over and replay.
async fn serve(state: &AppState, tx: &Sender) -> Result<()> {
    let (client, mut connection) =
        tokio_postgres::connect(&state.config.runtime.database.url, NoTls).await?;
    let (wake, mut changes) = tokio::sync::watch::channel(0u64);
    let driver = async move {
        while let Some(message) = std::future::poll_fn(|cx| connection.poll_message(cx)).await {
            if let AsyncMessage::Notification(note) = message? {
                wake.send_modify(|generation| {
                    if note.payload() == "config" {
                        *generation += 1;
                    }
                });
            }
        }
        anyhow::bail!("PostgreSQL listener disconnected")
    };
    let work = async {
        anyhow::ensure!(
            client
                .query_one("SELECT pg_try_advisory_lock(182903, 2)", &[])
                .await?
                .get::<_, bool>(0),
            "Another Discord stream owns delivery"
        );
        client.batch_execute("LISTEN zc_discord").await?;
        state.database.discord_worker_cursor("watch-events").await?;
        let mut cursor: i64 = client
            .query_one(
                "SELECT COALESCE(MAX(id),0) FROM public.discord_activity_event",
                &[],
            )
            .await?
            .get(0);
        send(tx, json!({"type":"ready","through":cursor}))?;
        let mut rank = tokio::time::interval(Duration::from_secs(5));
        let mut tournaments = tokio::time::interval(Duration::from_secs(60));
        let mut previous = None;
        let mut generation = 0;
        let mut draining = false;
        loop {
            tokio::select! {
                changed = changes.changed(), if !draining => {
                    changed?;
                    let current = *changes.borrow_and_update();
                    if current != generation {
                        previous = None;
                        tournaments.reset_immediately();
                        generation = current;
                    }
                    draining = true;
                }
                _ = std::future::ready(()), if draining => {
                    draining = push_page(state, tx, &mut cursor).await?;
                }
                _ = rank.tick() => {
                    // Detect a half-open listener even if no event arrives.
                    tokio::time::timeout(Duration::from_secs(10), client.simple_query("SELECT 1")).await??;
                    if let Err(error) = state.database.flush_discord_rank_batches().await {
                        tracing::warn!(%error, "Discord rank flush failed");
                    }
                }
                _ = tournaments.tick() => {
                    match tournament_frame(state).await {
                        Ok(frame) if previous.as_ref() != Some(&frame) => {
                            match tournament_delivery(state, frame.clone()).await {
                                Ok(delivery) => {
                                    send(tx, delivery)?;
                                    previous = Some(frame);
                                }
                                Err(error) => tracing::warn!(%error, "Discord tournament recipients failed"),
                            }
                        }
                        Ok(_) => {},
                        Err(error) => tracing::warn!(%error, "Discord tournament snapshot failed"),
                    }
                }
            }
        }
    };
    tokio::select! { result = driver => result, result = work => result }
}

async fn push_page(state: &AppState, tx: &Sender, cursor: &mut i64) -> Result<bool> {
    const PAGE: i64 = 50;
    let mut events = state
        .database
        .discord_activity_events_after(*cursor, PAGE)
        .await?;
    if events.is_empty() {
        return Ok(false);
    }
    for event in &mut events {
        *cursor = event["id"]
            .as_str()
            .context("Missing activity ID")?
            .parse()?;
        if let Some(base) = &state.config.cdn_base_url {
            cdn::resolve_image_urls(event, base);
        }
        event["watches"] = Value::Array(
            state
                .database
                .matching_discord_watches(&targets(event))
                .await?,
        );
    }
    let feeds = state.database.enabled_discord_guild_feeds().await?;
    send(tx, json!({"type":"activity","events":events,"feeds":feeds}))?;
    Ok(events.len() == PAGE as usize)
}

async fn tournament_frame(state: &AppState) -> Result<Value> {
    let mut snapshots = state.database.discord_tournament_snapshots().await?;
    if let Some(base) = &state.config.cdn_base_url {
        for snapshot in &mut snapshots {
            cdn::resolve_image_urls(snapshot, base);
        }
    }
    let feeds = state
        .database
        .enabled_discord_guild_feeds()
        .await?
        .into_iter()
        .filter(|f| matches!(f["kind"].as_str(), Some("totw" | "totm" | "totd")))
        .collect::<Vec<_>>();
    Ok(json!({"type":"tournaments","snapshots":snapshots,"feeds":feeds}))
}

// Resolve recipients only when a tournament or configuration changes.
// Delivery writes do not themselves invalidate the comparison snapshot.
async fn tournament_delivery(state: &AppState, mut frame: Value) -> Result<Value> {
    let mut ids = Vec::new();
    for snapshot in frame["snapshots"]
        .as_array_mut()
        .context("Missing tournaments")?
    {
        let kind = match snapshot["tournamentType"].as_i64() {
            Some(0) => "totw",
            Some(1) => "totm",
            Some(2) => "totd",
            _ => continue,
        };
        let id = snapshot["tournamentId"]
            .as_i64()
            .context("Missing tournament ID")?;
        ids.push(id);
        let slug = snapshot["tournamentSlug"]
            .as_str()
            .context("Missing tournament slug")?;
        let targets = [(
            "tournament".into(),
            vec![kind.into(), id.to_string(), slug.into()],
        )];
        snapshot["watches"] =
            Value::Array(state.database.matching_discord_watches(&targets).await?);
    }
    let mut messages = std::collections::HashMap::new();
    for feed in frame["feeds"].as_array_mut().context("Missing feeds")? {
        let guild = feed["guildId"]
            .as_str()
            .context("Missing guild")?
            .parse::<i64>()?;
        if let std::collections::hash_map::Entry::Vacant(entry) = messages.entry(guild) {
            let mut data = state.database.discord_guild_state(guild).await?;
            let rows = data["tournamentMessages"]
                .as_array_mut()
                .context("Missing tournament messages")?;
            rows.retain(|row| {
                row["idTournament"]
                    .as_i64()
                    .is_some_and(|id| ids.contains(&id))
            });
            entry.insert(std::mem::take(rows));
        }
        feed["tournamentMessages"] = Value::Array(messages[&guild].clone());
    }
    Ok(frame)
}

fn targets(event: &Value) -> Vec<(String, Vec<String>)> {
    let mut players = Vec::new();
    if event["kind"] == "world_record" {
        players.extend([
            &event["userId"],
            &event["previousUserId"],
            &event["user"]["id"],
            &event["previousUser"]["id"],
        ]);
    }
    if event["kind"] == "rank_batch" {
        for change in event["payload"]["changes"].as_array().into_iter().flatten() {
            let valid = |v: &Value| {
                v.as_i64()
                    .is_some_and(|n| n == -1 || (1..=i64::from(i32::MAX)).contains(&n))
            };
            if valid(&change["rank"])
                && valid(&change["previousRank"])
                && change["rank"] != change["previousRank"]
            {
                players.push(&change["idUser"]);
            }
        }
    }
    let level = &event["level"];
    let item = &level["levelItems"]["nodes"][0];
    let author = &item["author"];
    [
        ("player", players),
        ("level", vec![&level["id"], &level["xxHash"], &item["name"]]),
        (
            "author",
            vec![&author["id"], &author["steamId"], &author["steamName"]],
        ),
    ]
    .into_iter()
    .filter_map(|(kind, values)| {
        let ids: Vec<_> = values
            .into_iter()
            .filter_map(|v| match v {
                Value::String(s) => Some(s.trim().to_lowercase()),
                Value::Number(n) if n.as_i64().is_some_and(|id| id > 0) => Some(n.to_string()),
                _ => None,
            })
            .filter(|s| !s.is_empty() && s.len() <= 128)
            .collect();
        (!ids.is_empty()).then(|| (kind.to_string(), ids))
    })
    .collect()
}
