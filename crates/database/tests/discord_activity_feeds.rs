use anyhow::{Result, ensure};
use serde_json::json;
use zc_database::Database;

#[tokio::test]
#[ignore = "requires disposable local PostgreSQL named discord_feeds_test"]
async fn activity_pages_and_rank_users_preserve_nullable_fields_and_cursors() -> Result<()> {
    zc_core::environment::initialize()?;
    let url = zc_core::environment::var("ZC_TEST_DATABASE_URL")?;
    let parsed = url::Url::parse(&url)?;
    ensure!(
        parsed.host_str() == Some("127.0.0.1") && parsed.path() == "/discord_feeds_test",
        "Dedicated disposable database required"
    );
    let (client, connection) = tokio_postgres::connect(&url, tokio_postgres::NoTls).await?;
    tokio::spawn(async move {
        let _ = connection.await;
    });
    // Only production-shaped columns used by these services are needed.
    client
        .batch_execute(include_str!(
            "fixtures/discord_activity_feeds/create_zc_private.sql"
        ))
        .await?;
    let database = Database::connect(&url, 2).await?;
    let users = database.discord_users_lookup(&[2, 1, 1, 999]).await?;
    assert_eq!(
        users,
        vec![
            json!({"id":1,"steamName":"Fixture player","discordId":"123456789012345678","points":123000}),
            json!({"id":2,"steamName":null,"discordId":null,"points":null})
        ]
    );
    assert!(database.discord_users_lookup(&[]).await?.is_empty());
    let first = database.discord_activity_events_after(-3, 500).await?;
    assert_eq!(first.len(), 500);
    assert_eq!(first[0]["id"], "1");
    assert_eq!(first[499]["id"], "500");
    assert_eq!(
        first[0]["level"]["levelItems"]["nodes"][0]["imageUrl"],
        "https://example.com/track.jpg"
    );
    database
        .advance_discord_guild_feed_cursor(1, "world_record", 500)
        .await?;
    let next = database.discord_activity_events_after(500, 500).await?;
    assert_eq!(
        next.iter()
            .map(|event| event["kind"].as_str().unwrap())
            .collect::<Vec<_>>(),
        vec!["world_record", "workshop", "rank_batch"]
    );
    assert!(next[2]["level"].is_null());
    assert_eq!(next[2]["payload"]["changes"][0]["idUser"], 1);
    assert_eq!(
        database.discord_worker_cursor("watch-events").await?["cursorEventId"],
        "500"
    );
    database
        .advance_discord_worker_cursor("watch-events", 503)
        .await?;
    assert_eq!(
        database.discord_worker_cursor("watch-events").await?["cursorEventId"],
        "503"
    );
    assert!(
        database
            .advance_discord_guild_feed_cursor(1, "world_record", 499)
            .await?
            .is_none()
    );
    assert_eq!(
        database.enabled_discord_guild_feeds().await?[0]["cursorEventId"],
        "500"
    );
    client
        .batch_execute(concat!(
            "BEGIN; ",
            include_str!("../migrations/20261220000000_discord_push/up.sql"),
            " COMMIT;"
        ))
        .await?;
    let (other, connection) = tokio_postgres::connect(&url, tokio_postgres::NoTls).await?;
    let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
    tokio::spawn(async move {
        let mut connection = connection;
        while let Some(Ok(message)) = std::future::poll_fn(|cx| connection.poll_message(cx)).await {
            if let tokio_postgres::AsyncMessage::Notification(n) = message {
                let _ = tx.send(n.payload().to_owned());
            }
        }
    });
    other.batch_execute("LISTEN zc_discord").await?;
    client.batch_execute("BEGIN; INSERT INTO public.discord_activity_event(kind) VALUES ('world_record'); ROLLBACK; BEGIN; INSERT INTO public.discord_activity_event(kind) VALUES ('world_record');").await?;
    let second = other.query_one(
        "INSERT INTO public.discord_activity_event(kind) VALUES ('world_record') RETURNING id",
        &[],
    );
    tokio::pin!(second);
    use tokio::time::{Duration, timeout};
    assert!(
        timeout(Duration::from_millis(100), &mut second)
            .await
            .is_err()
    );
    assert!(rx.try_recv().is_err());
    client.batch_execute("COMMIT").await?;
    assert_eq!(second.await?.get::<_, i64>(0), 507);
    for _ in 0..2 {
        assert_eq!(
            timeout(Duration::from_secs(2), rx.recv()).await?.as_deref(),
            Some("activity")
        );
    }
    let (a, b) = tokio::try_join!(
        database.claim_discord_delivery(1, 501, "world_record", 2),
        database.claim_discord_delivery(1, 501, "world_record", 2)
    )?;
    assert_ne!(a["token"].is_null(), b["token"].is_null());
    let token = a["token"].as_str().or(b["token"].as_str()).unwrap();
    assert_eq!(
        database
            .finish_discord_delivery(1, 501, "world_record", 2, "invalid", Some(24), None)
            .await?,
        false
    );
    for _ in 0..2 {
        assert_eq!(
            database
                .finish_discord_delivery(1, 501, "world_record", 2, token, Some(24), None)
                .await?,
            true
        );
    }
    assert_eq!(
        database.enabled_discord_guild_feeds().await?[0]["cursorEventId"],
        "501"
    );
    assert_eq!(
        database
            .claim_discord_delivery(1, 501, "world_record", 2)
            .await?["sent"],
        true
    );
    let first = database
        .claim_discord_delivery(1, 502, "world_record", 2)
        .await?;
    let first = first["token"].as_str().unwrap();
    assert_eq!(
        database
            .finish_discord_delivery(1, 502, "world_record", 2, first, None, Some("send failed"))
            .await?,
        true
    );
    assert_eq!(
        database.enabled_discord_guild_feeds().await?[0]["cursorEventId"],
        "501"
    );
    let retried = database
        .claim_discord_delivery(1, 502, "world_record", 2)
        .await?;
    let retried = retried["token"].as_str().unwrap();
    assert_ne!(first, retried);
    client.batch_execute("UPDATE zc_private.discord_delivery SET date_updated=now()-interval '6 minutes' WHERE event_id=502").await?;
    let reclaimed = database
        .claim_discord_delivery(1, 502, "world_record", 2)
        .await?;
    let reclaimed = reclaimed["token"].as_str().unwrap();
    assert_ne!(retried, reclaimed);
    assert_eq!(
        database
            .finish_discord_delivery(1, 502, "world_record", 2, retried, Some(25), None)
            .await?,
        false
    );
    client
        .batch_execute("UPDATE zc_private.discord_guild_feed SET channel_id=3 WHERE guild_id=1")
        .await?;
    assert_eq!(
        timeout(Duration::from_secs(2), rx.recv()).await?.as_deref(),
        Some("config")
    );
    assert_eq!(
        database
            .finish_discord_delivery(1, 502, "world_record", 2, reclaimed, Some(25), None)
            .await?,
        false
    );
    assert_eq!(
        database.enabled_discord_guild_feeds().await?[0]["cursorEventId"],
        "501"
    );
    client
        .batch_execute(include_str!(
            "../migrations/20261220000000_discord_push/down.sql"
        ))
        .await?;
    Ok(())
}
