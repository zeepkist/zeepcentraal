use super::*;
use serde::Deserialize;

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Frame {
    Ready {
        through: i64,
    },
    Activity {
        events: Vec<ActivityEvent>,
        feeds: Vec<GuildFeed>,
    },
    Tournaments {
        snapshots: Vec<TournamentSnapshot>,
        feeds: Vec<GuildFeed>,
    },
}

pub(super) async fn run(
    http: &Http,
    backend: &Backend,
    frontend: &reqwest::Url,
    mut stopped: oneshot::Receiver<()>,
) {
    let mut delay = 1u64;
    loop {
        let started = tokio::time::Instant::now();
        match session(http, backend, frontend, &mut stopped).await {
            Ok(()) => return,
            Err(error) => tracing::warn!(%error,"Discord stream disconnected"),
        }
        if started.elapsed() >= Duration::from_secs(60) {
            delay = 1;
        }
        let jitter = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .subsec_millis();
        tokio::select! {
            _ = &mut stopped => return,
            _ = tokio::time::sleep(Duration::from_millis(delay * 1000 + u64::from(jitter))) => {},
        }
        delay = (delay * 2).min(30);
    }
}

// Axum emits one JSON data line per event. Keep bytes until newline so
// transport chunk boundaries never split a UTF-8 character during decoding.
#[derive(Default)]
struct Decoder(Vec<u8>);
impl Decoder {
    fn push(&mut self, chunk: &[u8]) -> Result<Vec<Frame>> {
        let mut frames = Vec::new();
        for part in chunk.split_inclusive(|b| *b == b'\n') {
            anyhow::ensure!(
                self.0.len() + part.len() <= 8 * 1024 * 1024,
                "Discord frame too large"
            );
            self.0.extend_from_slice(part);
            if part.ends_with(b"\n") {
                if let Some(data) = self.0.strip_prefix(b"data:") {
                    // Resolve arbitrary_precision decimals before Serde buffers the
                    // internally tagged frame, or race times look like maps to f32.
                    let value = serde_json::from_slice(data)?;
                    frames.push(serde_json::from_value(value)?);
                }
                self.0.clear();
            }
        }
        Ok(frames)
    }
}

async fn recover(
    http: &Http,
    backend: &Backend,
    frontend: &reqwest::Url,
    through: i64,
) -> Result<bool> {
    loop {
        let (more, failed) = recover_page(http, backend, frontend, through).await?;
        if !more {
            return Ok(failed);
        }
    }
}

async fn session(
    http: &Http,
    backend: &Backend,
    frontend: &reqwest::Url,
    stopped: &mut oneshot::Receiver<()>,
) -> Result<()> {
    let mut response = tokio::select! {
        _ = &mut *stopped => return Ok(()),
        response = backend.event_stream() => response?,
    };
    let mut decoder = Decoder::default();
    let mut cursor = None;
    let mut next_retry = tokio::time::Instant::now();
    let mut retry = false;
    let mut pending: Option<(Vec<GuildFeed>, Vec<TournamentSnapshot>)> = None;
    loop {
        let chunk = tokio::select! {
            _ = &mut *stopped => return Ok(()),
            _ = tokio::time::sleep_until(next_retry), if retry || pending.is_some() => {
                if retry {
                    retry = recover(http, backend, frontend, cursor.context("Missing stream cursor")?).await?;
                }
                if let Some((feeds, snapshots)) = &pending
                    && dispatch_tournaments(http, backend, frontend, feeds, snapshots).await.is_ok()
                {
                    pending = None;
                }
                next_retry = tokio::time::Instant::now() + Duration::from_secs(5);
                continue;
            }
            chunk = response.chunk() => chunk?.context("Discord event stream closed")?,
        };
        for frame in decoder.push(&chunk)? {
            let was_healthy = !retry && pending.is_none();
            match frame {
                Frame::Ready { through } => {
                    anyhow::ensure!(cursor.is_none(), "Duplicate stream start");
                    cursor = Some(through);
                    retry = recover(http, backend, frontend, through).await?;
                }
                Frame::Activity { events, feeds } => {
                    let mut through = cursor.context("Missing stream start")?;
                    for event in &events {
                        let id = event.id.parse::<i64>()?;
                        anyhow::ensure!(
                            id > through && event.watches.is_some(),
                            "Invalid live activity"
                        );
                        through = id;
                    }
                    cursor = Some(through);
                    // While retrying, replay through the latest received ID. Never
                    // let a later live event skip a failed delivery.
                    if !retry {
                        retry = dispatch_live(http, backend, frontend, &events, &feeds).await;
                    }
                }
                Frame::Tournaments {
                    mut snapshots,
                    mut feeds,
                } => {
                    pending =
                        match dispatch_tournaments(http, backend, frontend, &feeds, &snapshots)
                            .await
                        {
                            Ok(()) => None,
                            Err(error) => {
                                tracing::warn!(%error,"Retrying tournament delivery");
                                // Refresh persisted state after partial success.
                                for feed in &mut feeds {
                                    feed.tournament_messages = None;
                                }
                                for snapshot in &mut snapshots {
                                    snapshot.watches = None;
                                }
                                Some((feeds, snapshots))
                            }
                        };
                }
            }
            if was_healthy {
                next_retry = tokio::time::Instant::now() + Duration::from_secs(5);
            }
        }
    }
}

pub(super) async fn dispatch_live(
    http: &Http,
    backend: &Backend,
    frontend: &reqwest::Url,
    events: &[ActivityEvent],
    feeds: &[GuildFeed],
) -> bool {
    let mut ranks = RankBatches::new();
    let mut failed = false;
    if let Err(error) = dispatch_watches(http, backend, frontend, events, &mut ranks).await {
        tracing::warn!(%error,"Discord watch delivery failed");
        failed = true;
    }
    for feed in activity_feeds(feeds) {
        if let Err(error) = dispatch_feed(http, backend, frontend, feed, events, &mut ranks).await {
            tracing::warn!(%error,guild_id=%feed.guild_id,"Discord guild delivery failed");
            failed = true;
        }
    }
    failed
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    #[ignore = "measures one minute of idle HTTP traffic"]
    async fn idle_stream_never_polls() -> Result<()> {
        use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await?;
        let backend = Backend::new(
            format!("http://{}", listener.local_addr()?).parse()?,
            "fake-token".into(),
        )?;
        let http = serenity::http::HttpBuilder::without_token().build();
        let (stop, mut stopped) = oneshot::channel();
        let worker = tokio::spawn(async move {
            session(
                &http,
                &backend,
                &"https://example.com".parse().unwrap(),
                &mut stopped,
            )
            .await
        });
        let mut stream = None;
        for path in [
            "/discord-bot/events",
            "/discord-bot/workers/watch-events/cursor",
            "/discord-bot/guild-feeds/enabled",
        ] {
            let (socket, _) =
                tokio::time::timeout(Duration::from_secs(5), listener.accept()).await??;
            let mut reader = BufReader::new(socket);
            let mut line = String::new();
            reader.read_line(&mut line).await?;
            assert!(line.starts_with(&format!("GET {path} ")));
            loop {
                line.clear();
                if reader.read_line(&mut line).await? == 0 || line == "\r\n" {
                    break;
                }
            }
            let mut socket = reader.into_inner();
            if stream.is_none() {
                socket.write_all(b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nConnection: close\r\n\r\ndata: {\"type\":\"ready\",\"through\":0}\n\n").await?;
                stream = Some(socket);
            } else {
                let body = if path.ends_with("cursor") {
                    r#"{"cursorEventId":"0"}"#
                } else {
                    "[]"
                };
                socket.write_all(format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{body}",body.len()).as_bytes()).await?;
            }
        }
        let mut socket = stream.unwrap();
        for _ in 0..4 {
            assert!(
                tokio::time::timeout(Duration::from_secs(15), listener.accept())
                    .await
                    .is_err()
            );
            socket.write_all(b": heartbeat\n\n").await?;
            assert!(!worker.is_finished());
        }
        stop.send(()).unwrap();
        worker.await??;
        Ok(())
    }

    #[test]
    fn tournament_frame_decodes_decimal_standing_time() -> Result<()> {
        let frames = Decoder::default().push(
            concat!(
                r#"data: {"type":"tournaments","feeds":[],"snapshots":[{"tournamentId":68,"#,
                r#""tournamentType":2,"tournamentSlug":"2026-12-21","endAt":"2026-12-22T06:00:00Z","#,
                r#""levelName":"Test","entries":1,"standings":[{"userId":1,"time":45.125,"#,
                r#""rank":1,"points":1000}]}]}"#,
                "\n\n"
            )
            .as_bytes(),
        )?;
        let [Frame::Tournaments { snapshots, .. }] = frames.as_slice() else {
            panic!("Expected one tournament frame");
        };
        assert_eq!(snapshots[0].standings[0].time, 45.125);
        Ok(())
    }

    #[test]
    fn activity_frame_decodes_decimal_record_times() -> Result<()> {
        let frames = Decoder::default().push(
            concat!(
                r#"data: {"type":"activity","feeds":[],"events":[{"id":"7","kind":"world_record","#,
                r#""occurredAt":"2026-12-21T06:00:00Z","payload":{},"watches":[],"#,
                r#""record":{"time":45.125},"previousRecord":{"time":46.375}}]}"#,
                "\n\n"
            )
            .as_bytes(),
        )?;
        let [Frame::Activity { events, .. }] = frames.as_slice() else {
            panic!("Expected one activity frame");
        };
        assert_eq!(events[0].record.as_ref().unwrap().time, 45.125);
        assert_eq!(events[0].previous_record.as_ref().unwrap().time, 46.375);
        Ok(())
    }

    #[test]
    fn split_and_coalesced_frames() {
        let mut decoder = Decoder::default();
        assert!(
            decoder
                .push(b": heartbeat\n\ndata: {\"type\":\"rea")
                .unwrap()
                .is_empty()
        );
        let frames=decoder.push(b"dy\",\"through\":7}\n\ndata: {\"type\":\"activity\",\"events\":[],\"feeds\":[]}\n\n").unwrap();
        assert!(matches!(
            frames.as_slice(),
            [Frame::Ready { through: 7 }, Frame::Activity { .. }]
        ));
        assert!(decoder.push(b"data: bad\n").is_err());
    }
}
