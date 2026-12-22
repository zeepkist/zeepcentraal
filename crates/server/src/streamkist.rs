use crate::{AppState, problem::Problem};
use axum::{
    Json,
    extract::State,
    http::{HeaderValue, header},
    response::{IntoResponse, Response},
};
use std::{future::Future, sync::Arc, time::Duration};
use tokio::{sync::Mutex, time::Instant};
use zc_database::services::streamkist::StreamkistStats;

const CACHE_TTL: Duration = Duration::from_secs(3_600);

#[derive(Default)]
pub struct StatsCache {
    snapshot: Mutex<Option<(Instant, StreamkistStats)>>,
}

impl StatsCache {
    async fn get_or_fetch<F, Fut, E>(&self, fetch: F) -> Result<StreamkistStats, E>
    where
        F: FnOnce() -> Fut,
        Fut: Future<Output = Result<StreamkistStats, E>>,
    {
        // Keep the lock through refresh: concurrent requests reuse its completed snapshot.
        let mut snapshot = self.snapshot.lock().await;
        if let Some((fetched_at, stats)) = *snapshot
            && fetched_at.elapsed() < CACHE_TTL
        {
            return Ok(stats);
        }
        let stats = fetch().await?;
        *snapshot = Some((Instant::now(), stats));
        Ok(stats)
    }
}

#[utoipa::path(get, path = "/streamkist/stats", responses(
    (status = 200, body = StreamkistStats), (status = 500), (status = 503)
))]
pub async fn stats(State(state): State<Arc<AppState>>) -> Response {
    let result = state
        .streamkist_stats
        .get_or_fetch(|| async {
            if !state.database_readiness.is_ready() {
                return Err(Problem::service_unavailable());
            }
            state
                .database
                .streamkist_stats()
                .await
                .map_err(Problem::internal)
        })
        .await;
    let mut response = match result {
        Ok(stats) => Json(stats).into_response(),
        Err(error) => error.into_response(),
    };
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

#[derive(Default, serde::Deserialize, utoipa::IntoParams)]
#[serde(default, deny_unknown_fields)]
#[into_params(parameter_in = Query)]
pub struct Filters {
    period: String,
    game: String,
    user: String,
    metric: String,
    page: u32,
}

impl Filters {
    fn valid(&self) -> bool {
        let valid_id = |s: &str| match s.strip_prefix('@') {
            Some(name) => {
                !name.is_empty()
                    && name.len() <= 256
                    && name.bytes().all(|c| {
                        c.is_ascii_lowercase()
                            || c.is_ascii_digit()
                            || matches!(c, b'_' | b'-' | b'~')
                    })
            }
            None => s.len() <= 20 && s.bytes().all(|c| c.is_ascii_digit()),
        };
        let period = self.period.as_bytes();
        let valid_period = matches!(period.len(), 4 | 7)
            && period[..4].iter().all(u8::is_ascii_digit)
            && period[0] != b'0'
            && (period.len() == 4
                || matches!(
                    &period[4..],
                    b"-01"
                        | b"-02"
                        | b"-03"
                        | b"-04"
                        | b"-05"
                        | b"-06"
                        | b"-07"
                        | b"-08"
                        | b"-09"
                        | b"-10"
                        | b"-11"
                        | b"-12"
                ));
        (period.is_empty() || valid_period)
            && valid_id(&self.user)
            && valid_id(&self.game)
            && (self.user.is_empty() || self.game.is_empty())
            && matches!(self.metric.as_str(), "" | "streams" | "days" | "peak")
    }
}

#[utoipa::path(get,path="/streamkist/discovery",params(Filters),responses((status=200,body=Object),(status=400),(status=500)))]
pub async fn discovery(
    State(state): State<Arc<AppState>>,
    axum::extract::Query(q): axum::extract::Query<Filters>,
) -> Response {
    if !q.valid() {
        return axum::http::StatusCode::BAD_REQUEST.into_response();
    }
    match state
        .database
        .streamkist_discovery(
            &q.period,
            &q.game,
            &q.user,
            &q.metric,
            i64::from(q.page) * 100,
        )
        .await
    {
        Ok(data) => ([(header::CACHE_CONTROL, "public, max-age=300")], Json(data)).into_response(),
        Err(error) => Problem::internal(error).into_response(),
    }
}

#[utoipa::path(get,path="/streamkist/live",params(Filters),responses((status=200,body=[Object]),(status=400),(status=500)))]
pub async fn live(
    State(state): State<Arc<AppState>>,
    axum::extract::Query(q): axum::extract::Query<Filters>,
) -> Response {
    if !q.valid() {
        return axum::http::StatusCode::BAD_REQUEST.into_response();
    }
    match state.database.streamkist_live(&q.game, &q.user).await {
        Ok(data) => ([(header::CACHE_CONTROL, "no-store")], Json(data)).into_response(),
        Err(error) => Problem::internal(error).into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        Router,
        body::{Body, to_bytes},
        http::{Request, StatusCode},
    };
    use std::sync::atomic::{AtomicUsize, Ordering};
    use tower::ServiceExt;

    #[test]
    fn validates_periods_and_scope() {
        for period in ["", "2026", "2026-12"] {
            assert!(
                Filters {
                    period: period.into(),
                    ..Default::default()
                }
                .valid()
            );
        }
        for period in ["0000", "2026-13", "2026-00", "invalid"] {
            assert!(
                !Filters {
                    period: period.into(),
                    ..Default::default()
                }
                .valid()
            );
        }
        assert!(
            !Filters {
                game: "9".into(),
                user: "1".into(),
                ..Default::default()
            }
            .valid()
        );
    }

    mod support {
        use crate as zc_server;
        include!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/support/ghost_validation.rs"
        ));
    }

    struct UnusedStorage;
    #[async_trait::async_trait]
    impl zc_core::object_storage::ObjectStorage for UnusedStorage {
        async fn upload(&self, _: &str, _: Vec<u8>, _: &str) -> anyhow::Result<()> {
            unreachable!("Stats must not use object storage")
        }
        async fn download(
            &self,
            _: &str,
            _: zc_core::object_storage::DownloadConstraints<'_>,
        ) -> anyhow::Result<Vec<u8>> {
            unreachable!("Stats must not use object storage")
        }
        async fn delete(&self, _: &str) -> anyhow::Result<()> {
            unreachable!("Stats must not use object storage")
        }
    }

    async fn router(cached: bool) -> Router {
        let state = support::state(
            "postgres://fixture:fixture@127.0.0.1:1/stats_test",
            Arc::new(UnusedStorage),
            false,
        )
        .unwrap();
        state.database_readiness.set(false);
        if cached {
            *state.streamkist_stats.snapshot.lock().await = Some((Instant::now(), FIRST));
        }
        crate::app::router(state).unwrap()
    }

    #[tokio::test(start_paused = true)]
    async fn anonymous_http_cache_survives_readiness_outage_but_expired_cache_does_not() {
        let app = router(true).await;
        let response = app
            .clone()
            .oneshot(
                Request::get("/streamkist/stats")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(response.headers()[header::CACHE_CONTROL], "no-store");
        let body: serde_json::Value =
            serde_json::from_slice(&to_bytes(response.into_body(), 4096).await.unwrap()).unwrap();
        assert_eq!(
            body,
            serde_json::json!({"streams":10,"streamers":3,"categories":2,"guilds":4,"peakViewers":100})
        );
        tokio::time::advance(CACHE_TTL).await;
        let response = app
            .oneshot(
                Request::get("/streamkist/stats")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::SERVICE_UNAVAILABLE);
        assert_eq!(response.headers()[header::CACHE_CONTROL], "no-store");
        let response = router(false)
            .await
            .oneshot(
                Request::get("/streamkist/stats")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::SERVICE_UNAVAILABLE);
        assert_eq!(
            response.headers()[header::CONTENT_TYPE],
            "application/problem+json"
        );
    }

    #[tokio::test]
    async fn cors_allows_streamkist_only_for_stats_and_preserves_configured_origins() {
        let app = router(true).await;
        for (path, origin, allowed) in [
            ("/streamkist/stats", "https://streamkist.zeepki.st", true),
            (
                "/streamkist/discovery",
                "https://streamkist.zeepki.st",
                true,
            ),
            ("/streamkist/live", "https://streamkist.zeepki.st", true),
            ("/healthz", "https://streamkist.zeepki.st", false),
            ("/streamkist/stats", "https://other.example", false),
            ("/healthz", "http://localhost:4000", true),
        ] {
            for method in ["GET", "OPTIONS"] {
                let response = app
                    .clone()
                    .oneshot(
                        Request::builder()
                            .method(method)
                            .uri(path)
                            .header(header::ORIGIN, origin)
                            .header(header::ACCESS_CONTROL_REQUEST_METHOD, "GET")
                            .body(Body::empty())
                            .unwrap(),
                    )
                    .await
                    .unwrap();
                assert_eq!(
                    response
                        .headers()
                        .get(header::ACCESS_CONTROL_ALLOW_ORIGIN)
                        .map(|value| value.to_str().unwrap()),
                    allowed.then_some(origin)
                );
            }
        }
    }

    const FIRST: StreamkistStats = StreamkistStats {
        streams: 10,
        streamers: 3,
        categories: 2,
        guilds: 4,
        peak_viewers: 100,
    };
    const SECOND: StreamkistStats = StreamkistStats {
        streams: 20,
        streamers: 6,
        categories: 3,
        guilds: 5,
        peak_viewers: 100,
    };

    #[tokio::test(start_paused = true)]
    async fn cold_reuse_exact_expiry_and_fetch_completion_timestamp() {
        let cache = StatsCache::default();
        let first = cache
            .get_or_fetch(|| async {
                tokio::time::sleep(Duration::from_secs(10)).await;
                Ok::<_, ()>(FIRST)
            })
            .await
            .unwrap();
        assert_eq!(first, FIRST);
        tokio::time::advance(CACHE_TTL - Duration::from_secs(1)).await;
        assert_eq!(
            cache
                .get_or_fetch(|| async { Err::<StreamkistStats, _>(()) })
                .await
                .unwrap(),
            FIRST
        );
        tokio::time::advance(Duration::from_secs(1)).await;
        assert_eq!(
            cache
                .get_or_fetch(|| async { Ok::<_, ()>(SECOND) })
                .await
                .unwrap(),
            SECOND
        );
    }

    #[tokio::test(start_paused = true)]
    async fn concurrent_requests_share_cold_and_expired_refresh() {
        let cache = Arc::new(StatsCache::default());
        let calls = Arc::new(AtomicUsize::new(0));
        for expected in [1, 2] {
            let mut tasks = Vec::new();
            for _ in 0..12 {
                let cache = cache.clone();
                let calls = calls.clone();
                tasks.push(tokio::spawn(async move {
                    cache
                        .get_or_fetch(|| async {
                            calls.fetch_add(1, Ordering::SeqCst);
                            tokio::time::sleep(Duration::from_secs(1)).await;
                            Ok::<_, ()>(FIRST)
                        })
                        .await
                        .unwrap()
                }));
            }
            for task in tasks {
                assert_eq!(task.await.unwrap(), FIRST);
            }
            assert_eq!(calls.load(Ordering::SeqCst), expected);
            tokio::time::advance(CACHE_TTL).await;
        }
    }

    #[tokio::test(start_paused = true)]
    async fn failed_refresh_never_serves_stale_or_resets_ttl() {
        let cache = StatsCache::default();
        assert!(
            cache
                .get_or_fetch(|| async { Err::<StreamkistStats, _>("offline") })
                .await
                .is_err()
        );
        assert!(cache.snapshot.lock().await.is_none());
        cache
            .get_or_fetch(|| async { Ok::<_, &str>(FIRST) })
            .await
            .unwrap();
        let timestamp = cache.snapshot.lock().await.unwrap().0;
        tokio::time::advance(CACHE_TTL).await;
        assert_eq!(
            cache
                .get_or_fetch(|| async { Err::<StreamkistStats, _>("offline") })
                .await,
            Err("offline")
        );
        assert_eq!(cache.snapshot.lock().await.unwrap().0, timestamp);
        assert_eq!(
            cache
                .get_or_fetch(|| async { Ok::<_, &str>(SECOND) })
                .await
                .unwrap(),
            SECOND
        );
    }
}
