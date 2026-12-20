use anyhow::{Context, Result, bail};
use reqwest::{Client, Method, Url};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
use zc_core::telemetry::TracedRequest;

#[derive(Clone)]
pub struct Backend {
    client: Client,
    base_url: Url,
    api_token: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserState {
    pub linked_user: Option<Value>,
    pub preference: Option<Value>,
    #[serde(default)]
    pub watches: Vec<Watch>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Watch {
    pub id: String,
    pub kind: String,
    pub target_id: String,
    pub paused: bool,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GuildFeed {
    pub tournament_messages: Option<Vec<TournamentMessage>>,
    pub guild_id: String,
    pub kind: String,
    pub channel_id: String,
    pub enabled: bool,
    pub cursor_event_id: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkerCursor {
    pub cursor_event_id: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Delivery {
    pub token: Option<String>,
    pub sent: bool,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchingWatch {
    pub id: String,
    pub discord_id: String,
    pub last_delivery_key: Option<String>,
    pub matched_player_ids: Option<Vec<i32>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WatchTarget {
    kind: String,
    target_ids: Vec<String>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityEvent {
    pub watches: Option<Vec<MatchingWatch>>,
    pub id: String,
    pub kind: String,
    pub level_id: Option<i32>,
    pub user_id: Option<i32>,
    pub previous_user_id: Option<i32>,
    pub payload: Value,
    pub occurred_at: String,
    pub level: Option<ActivityLevel>,
    pub user: Option<ActivityUser>,
    pub previous_user: Option<ActivityUser>,
    pub record: Option<ActivityRecord>,
    pub previous_record: Option<ActivityRecord>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityLevel {
    pub id: i32,
    pub xx_hash: String,
    pub level_items: ActivityLevelItems,
    pub level_points: Option<ActivityLevelPoints>,
    pub personal_best_globals: ActivityCount,
}

#[derive(Clone, Debug, Deserialize)]
pub struct ActivityLevelItems {
    pub nodes: Vec<ActivityLevelItem>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityLevelItem {
    pub name: String,
    pub image_url: String,
    pub workshop_id: Option<String>,
    pub author: Option<ActivityUser>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct ActivityLevelPoints {
    pub points: i32,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityCount {
    pub total_count: i64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityUser {
    pub id: i32,
    pub steam_id: Option<String>,
    pub steam_name: Option<String>,
    pub discord_id: Option<String>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RankUser {
    pub id: i32,
    pub steam_name: Option<String>,
    pub discord_id: Option<String>,
    pub points: Option<i64>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityRecord {
    pub time: f32,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TournamentSnapshot {
    // Delivery metadata must not affect the content hash.
    #[serde(skip_serializing)]
    pub watches: Option<Vec<MatchingWatch>>,
    pub tournament_id: i32,
    pub tournament_type: i32,
    pub tournament_slug: String,
    pub end_at: String,
    pub level_name: String,
    pub image_url: Option<String>,
    pub entries: i64,
    pub standings: Vec<TournamentStanding>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TournamentStanding {
    pub user_id: i32,
    pub steam_name: Option<String>,
    pub discord_id: Option<String>,
    pub time: f32,
    pub rank: i32,
    pub points: i32,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeaderboardPage<T> {
    pub total_count: i64,
    pub rows: Vec<T>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GuildState {
    #[serde(default)]
    pub tournament_messages: Vec<TournamentMessage>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TournamentMessage {
    pub id_tournament: i32,
    pub channel_id: String,
    pub message_id: String,
    pub content_hash: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: i32,
    pub steam_id: Option<String>,
    pub steam_name: Option<String>,
    pub discord_id: Option<String>,
    pub points: i64,
    pub rank: i32,
    pub total_points: i64,
    pub world_records: i64,
    pub records: i64,
    pub personal_bests: i64,
    pub published_levels: i64,
    pub votes: i64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LevelProfile {
    pub id: i32,
    pub xx_hash: String,
    pub name: String,
    pub image_url: String,
    pub workshop_id: String,
    pub author_name: Option<String>,
    pub author_discord_id: Option<String>,
    pub points: i32,
    pub rating: f32,
    pub records: i64,
    pub personal_bests: i64,
    pub votes: i64,
    pub world_record: Option<LevelWorldRecord>,
    pub leaderboard: Vec<LevelStanding>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LevelWorldRecord {
    pub time: f32,
    pub steam_name: Option<String>,
    pub discord_id: Option<String>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LevelStanding {
    pub rank: i64,
    pub time: f32,
    pub steam_name: Option<String>,
    pub discord_id: Option<String>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct SearchChoice {
    pub name: String,
    pub value: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RandomLevel {
    pub xx_hash: String,
    pub name: String,
    pub points: i32,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserStatistics {
    pub steam_name: Option<String>,
    pub discord_id: String,
    pub records: i64,
    pub personal_bests: i64,
    pub world_records: i64,
    pub levels: i64,
    pub votes: i64,
    pub samples: i64,
    pub distance: f64,
    pub time: f64,
    pub average_speed: f64,
    pub average_gforce: f64,
    pub max_speed: f64,
    pub max_gforce: f64,
    pub distance_on_tarmac: f64,
    pub distance_on_grass: f64,
    pub distance_on_sand: f64,
    pub distance_on_soap: f64,
    pub distance_on_wood: f64,
    pub distance_on_mud: f64,
    pub distance_on_ice1: f64,
    pub distance_on_ice2: f64,
    pub distance_on_ice3: f64,
    pub distance_in_air: f64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistLevel {
    pub id: i32,
    pub xx_hash: String,
    pub workshop_id: String,
    pub file_uid: String,
    pub name: String,
    pub file_author: String,
    pub points: i32,
    pub records: i64,
}

impl Backend {
    pub fn new(base_url: Url, api_token: String) -> Result<Self> {
        Ok(Self {
            client: Client::builder()
                .timeout(std::time::Duration::from_secs(10))
                .build()?,
            base_url,
            api_token,
        })
    }

    async fn request<T: DeserializeOwned>(
        &self,
        method: Method,
        path: &str,
        body: Option<Value>,
    ) -> Result<T> {
        let url = self
            .base_url
            .join(path)
            .context("Invalid Discord backend path")?;
        let mut request = self
            .client
            .request(method.clone(), url)
            .bearer_auth(&self.api_token);
        if let Some(body) = body {
            request = request.json(&body);
        }
        let response = request
            .send_traced()
            .await
            .context("Discord backend unavailable")?;
        let status = response.status();
        if !status.is_success() {
            let detail = response.text().await.unwrap_or_default();
            bail!(
                "Discord backend {method} {path} returned {status}: {}",
                detail.chars().take(300).collect::<String>()
            );
        }
        response
            .json()
            .await
            .context("Discord backend returned invalid JSON")
    }

    pub async fn ready(&self) -> Result<()> {
        let response = self
            .client
            .get(self.base_url.join("/healthz")?)
            .send_traced()
            .await?;
        anyhow::ensure!(
            response.status().is_success(),
            "backend health returned {}",
            response.status()
        );
        Ok(())
    }

    pub async fn user(&self, discord_id: u64) -> Result<UserState> {
        self.request(
            Method::GET,
            &format!("/discord-bot/users/{discord_id}"),
            None,
        )
        .await
    }

    pub async fn guild(&self, guild_id: u64) -> Result<Value> {
        self.request(
            Method::GET,
            &format!("/discord-bot/guilds/{guild_id}"),
            None,
        )
        .await
    }

    pub async fn guild_runtime(&self, guild_id: &str) -> Result<GuildState> {
        self.request(
            Method::GET,
            &format!("/discord-bot/guilds/{guild_id}"),
            None,
        )
        .await
    }

    pub async fn redeem(&self, code: &str, discord_id: u64) -> Result<Value> {
        self.request(
            Method::POST,
            "/discord-bot/link/redeem",
            Some(json!({"code":code,"discordId":discord_id.to_string()})),
        )
        .await
    }

    pub async fn unlink(&self, discord_id: u64) -> Result<Value> {
        self.request(
            Method::DELETE,
            &format!("/discord-bot/users/{discord_id}/link"),
            None,
        )
        .await
    }

    pub async fn preference(&self, discord_id: u64, enabled: bool) -> Result<Value> {
        self.request(
            Method::PATCH,
            &format!("/discord-bot/users/{discord_id}/preferences"),
            Some(json!({"pingOnWorldRecordLoss":enabled})),
        )
        .await
    }

    pub async fn set_feed(
        &self,
        guild_id: u64,
        kind: &str,
        channel_id: u64,
        enabled: bool,
    ) -> Result<Value> {
        self.request(
            Method::PUT,
            &format!("/discord-bot/guilds/{guild_id}/feeds/{kind}"),
            Some(json!({"channelId":channel_id.to_string(),"enabled":enabled})),
        )
        .await
    }

    pub async fn add_watch(&self, discord_id: u64, kind: &str, target_id: &str) -> Result<Value> {
        self.request(
            Method::POST,
            &format!("/discord-bot/users/{discord_id}/watches"),
            Some(json!({"kind":kind,"targetId":target_id})),
        )
        .await
    }

    pub async fn remove_watch(&self, discord_id: u64, watch_id: &str) -> Result<Value> {
        self.request(
            Method::DELETE,
            &format!("/discord-bot/users/{discord_id}/watches/{watch_id}"),
            None,
        )
        .await
    }

    pub async fn enabled_feeds(&self) -> Result<Vec<GuildFeed>> {
        self.request(Method::GET, "/discord-bot/guild-feeds/enabled", None)
            .await
    }

    pub async fn worker_cursor(&self, key: &str) -> Result<WorkerCursor> {
        self.request(
            Method::GET,
            &format!("/discord-bot/workers/{key}/cursor"),
            None,
        )
        .await
    }

    pub async fn events_after(&self, cursor: i64) -> Result<Vec<ActivityEvent>> {
        self.request(
            Method::GET,
            &format!("/discord-bot/activity-events?after={cursor}&limit=500"),
            None,
        )
        .await
    }

    pub async fn current_tournaments(&self) -> Result<Vec<TournamentSnapshot>> {
        self.request(Method::GET, "/discord-bot/tournaments/current", None)
            .await
    }

    pub async fn tournament_standings(
        &self,
        tournament_id: i32,
        offset: i64,
        limit: i64,
    ) -> Result<LeaderboardPage<TournamentStanding>> {
        self.request(
            Method::GET,
            &format!(
                "/discord-bot/tournaments/{tournament_id}/standings?offset={offset}&limit={limit}"
            ),
            None,
        )
        .await
    }

    pub async fn profile(&self, kind: &str, identifier: &str) -> Result<Profile> {
        self.request(
            Method::GET,
            &format!("/discord-bot/profiles/{identifier}?kind={kind}"),
            None,
        )
        .await
    }

    pub async fn users_lookup(&self, user_ids: &[i32]) -> Result<Vec<RankUser>> {
        self.request(
            Method::POST,
            "/discord-bot/users/lookup",
            Some(json!({"userIds": user_ids})),
        )
        .await
    }

    pub async fn event_stream(&self) -> Result<reqwest::Response> {
        let response = Client::builder()
            .connect_timeout(std::time::Duration::from_secs(10))
            .read_timeout(std::time::Duration::from_secs(45))
            .build()?
            .get(self.base_url.join("/discord-bot/events")?)
            .bearer_auth(&self.api_token)
            .send_traced()
            .await?
            .error_for_status()?;
        anyhow::ensure!(
            response
                .headers()
                .get("content-type")
                .is_some_and(|v| v.as_bytes().starts_with(b"text/event-stream")),
            "Expected Discord event stream"
        );
        Ok(response)
    }

    pub async fn level(&self, query: &str) -> Result<LevelProfile> {
        self.request(
            Method::POST,
            "/discord-bot/levels/lookup",
            Some(json!({"query":query})),
        )
        .await
    }

    pub async fn level_standings(
        &self,
        level_id: i32,
        offset: i64,
        limit: i64,
    ) -> Result<LeaderboardPage<LevelStanding>> {
        self.request(
            Method::GET,
            &format!("/discord-bot/levels/{level_id}/standings?offset={offset}&limit={limit}"),
            None,
        )
        .await
    }

    pub async fn level_search(&self, query: &str) -> Result<Vec<SearchChoice>> {
        self.request(
            Method::POST,
            "/discord-bot/levels/search",
            Some(json!({"query":query})),
        )
        .await
    }

    pub async fn random_level(&self, minimum_points: i64) -> Result<RandomLevel> {
        self.request(
            Method::GET,
            &format!("/discord-bot/levels/random?minimumPoints={minimum_points}"),
            None,
        )
        .await
    }

    pub async fn user_statistics(
        &self,
        discord_id: u64,
        range: &str,
        from: Option<&str>,
        to: Option<&str>,
    ) -> Result<UserStatistics> {
        let mut url = self
            .base_url
            .join(&format!("/discord-bot/users/{discord_id}/statistics"))?;
        {
            let mut query = url.query_pairs_mut();
            query.append_pair("range", range);
            if let Some(from) = from {
                query.append_pair("from", from);
            }
            if let Some(to) = to {
                query.append_pair("to", to);
            }
        }
        let response = self
            .client
            .get(url)
            .bearer_auth(&self.api_token)
            .send_traced()
            .await
            .context("Discord backend unavailable")?;
        let status = response.status();
        if !status.is_success() {
            bail!(
                "Discord backend statistics returned {status}: {}",
                response
                    .text()
                    .await
                    .unwrap_or_default()
                    .chars()
                    .take(300)
                    .collect::<String>()
            );
        }
        Ok(response.json().await?)
    }

    #[allow(clippy::too_many_arguments)]
    pub async fn playlist(
        &self,
        discord_id: u64,
        count: i64,
        sort: &str,
        without_wr: bool,
        without_pb: bool,
        no_records: bool,
    ) -> Result<Vec<PlaylistLevel>> {
        self.request(
            Method::POST,
            "/discord-bot/playlists",
            Some(json!({
                "discordId":discord_id.to_string(),"count":count,"sort":sort,
                "withoutWr":without_wr,"withoutPb":without_pb,"noRecords":no_records,
            })),
        )
        .await
    }

    pub async fn recommended_playlist(
        &self,
        discord_id: u64,
        count: i64,
    ) -> Result<Vec<PlaylistLevel>> {
        self.request(
            Method::POST,
            "/discord-bot/playlists/recommended",
            Some(json!({"discordId":discord_id.to_string(),"count":count})),
        )
        .await
    }

    pub async fn advance_worker(&self, key: &str, event_id: &str) -> Result<Value> {
        self.request(
            Method::POST,
            &format!("/discord-bot/workers/{key}/cursor"),
            Some(json!({"eventId":event_id})),
        )
        .await
    }

    pub async fn advance_feed(&self, guild_id: &str, kind: &str, event_id: &str) -> Result<Value> {
        self.request(
            Method::POST,
            &format!("/discord-bot/guilds/{guild_id}/feeds/{kind}/cursor"),
            Some(json!({"eventId":event_id})),
        )
        .await
    }

    async fn delivery_operation<T: DeserializeOwned>(
        &self,
        feed: &GuildFeed,
        event: &ActivityEvent,
        token: Option<&str>,
        message: Option<u64>,
        error: Option<&str>,
    ) -> Result<T> {
        self.request(Method::POST,&format!("/discord-bot/guilds/{}/deliveries/{}/claim",feed.guild_id,event.id),
        Some(json!({"kind":feed.kind,"channelId":feed.channel_id,"token":token,"messageId":message.map(|id|id.to_string()),"lastError":error}))).await
    }

    pub async fn claim(&self, feed: &GuildFeed, event: &ActivityEvent) -> Result<Delivery> {
        self.delivery_operation(feed, event, None, None, None).await
    }

    pub async fn finish(
        &self,
        feed: &GuildFeed,
        event: &ActivityEvent,
        token: &str,
        message: Option<u64>,
        error: Option<&str>,
    ) -> Result<()> {
        let saved: bool = self
            .delivery_operation(feed, event, Some(token), message, error)
            .await?;
        anyhow::ensure!(saved, "Discord delivery claim expired or feed changed");
        Ok(())
    }

    pub async fn matching_watches(&self, event: &ActivityEvent) -> Result<Vec<MatchingWatch>> {
        let mut player = Vec::new();
        if event.kind == "world_record" {
            player = [event.user_id, event.previous_user_id]
                .into_iter()
                .flatten()
                .filter(|id| *id > 0)
                .map(|id| id.to_string())
                .collect::<Vec<_>>();
            for user in [event.user.as_ref(), event.previous_user.as_ref()]
                .into_iter()
                .flatten()
            {
                if user.id > 0 {
                    player.push(user.id.to_string());
                }
            }
        }
        let mut level = Vec::new();
        let mut author = Vec::new();
        if let Some(value) = &event.level {
            level.push(value.id.to_string());
            level.push(value.xx_hash.clone());
            if let Some(item) = value.level_items.nodes.first() {
                level.push(item.name.clone());
                if let Some(value) = &item.author {
                    author.push(value.id.to_string());
                    if let Some(id) = &value.steam_id {
                        author.push(id.clone());
                    }
                    if let Some(name) = &value.steam_name {
                        author.push(name.clone());
                    }
                }
            }
        }
        if event.kind == "rank_batch" {
            player.extend(
                crate::rank::changes(event)
                    .into_iter()
                    .map(|change| change.id_user.to_string()),
            );
        }
        self.matching_watch_targets(json!([
            {"kind":"player","targetIds":player},
            {"kind":"level","targetIds":level},
            {"kind":"author","targetIds":author},
        ]))
        .await
    }

    pub async fn matching_watch_targets(&self, targets: Value) -> Result<Vec<MatchingWatch>> {
        let targets: Vec<WatchTarget> =
            serde_json::from_value(targets).context("Invalid Discord watch targets")?;
        let mut normalized = BTreeMap::<String, BTreeSet<String>>::new();
        for target in targets {
            for id in target.target_ids {
                let id = id.trim().to_lowercase();
                if !id.is_empty() && id.len() <= 128 {
                    normalized
                        .entry(target.kind.clone())
                        .or_default()
                        .insert(id);
                }
            }
        }
        let mut requests = Vec::<Vec<Value>>::new();
        for (kind, ids) in normalized {
            let ids = ids.into_iter().collect::<Vec<_>>();
            for (index, chunk) in ids.chunks(50).enumerate() {
                if index == requests.len() {
                    requests.push(Vec::new());
                }
                requests[index].push(json!({"kind":kind,"targetIds":chunk}));
            }
        }
        let mut watches = BTreeMap::<String, MatchingWatch>::new();
        for targets in requests {
            let matches: Vec<MatchingWatch> = self
                .request(
                    Method::POST,
                    "/discord-bot/watches/matches",
                    Some(json!({"targets":targets})),
                )
                .await?;
            for watch in matches {
                if let Some(existing) = watches.get_mut(&watch.id) {
                    match (&mut existing.matched_player_ids, watch.matched_player_ids) {
                        (Some(existing), Some(ids)) => {
                            existing.extend(ids);
                            existing.sort_unstable();
                            existing.dedup();
                        }
                        (existing, _) => *existing = None,
                    }
                } else {
                    watches.insert(watch.id.clone(), watch);
                }
            }
        }
        Ok(watches.into_values().collect())
    }

    pub async fn update_watch(
        &self,
        watch_id: &str,
        paused: bool,
        last_error: Option<&str>,
        delivery_key: Option<&str>,
    ) -> Result<Value> {
        self.request(
            Method::PATCH,
            &format!("/discord-bot/watches/{watch_id}/delivery"),
            Some(json!({
                "paused":paused,
                "lastError":last_error,
                "deliveryKey":delivery_key,
            })),
        )
        .await
    }

    pub async fn set_tournament_message(
        &self,
        guild_id: &str,
        tournament_id: i32,
        channel_id: &str,
        message_id: u64,
        content_hash: &str,
    ) -> Result<Value> {
        self.request(
            Method::PUT,
            &format!("/discord-bot/guilds/{guild_id}/tournaments/{tournament_id}/message"),
            Some(json!({
                "channelId":channel_id,
                "messageId":message_id.to_string(),
                "contentHash":content_hash,
            })),
        )
        .await
    }
}
