use anyhow::{Result, ensure};
use zc_database::Database;

const UP: &str = include_str!("../migrations/20261213000000_unsoaped/up.sql");
const DOWN: &str = include_str!("../migrations/20261213000000_unsoaped/down.sql");

#[tokio::test]
#[ignore = "requires empty disposable unsoaped_test schema clone"]
async fn generate_unsoaped() -> Result<()> {
    let url = std::env::var("ZC_TEST_DATABASE_URL")?;
    let parsed = url::Url::parse(&url)?;
    ensure!(
        parsed.host_str() == Some("127.0.0.1") && parsed.path() == "/unsoaped_test",
        "Dedicated local recap test database required"
    );
    let (mut client, connection) = tokio_postgres::connect(&url, tokio_postgres::NoTls).await?;
    tokio::spawn(async move { connection.await.expect("test connection") });
    let empty: bool = client
        .query_one("SELECT NOT EXISTS(SELECT FROM public.\"user\") ", &[])
        .await?
        .get(0);
    ensure!(empty, "Requires empty source and recap tables");
    if client
        .query_one("SELECT to_regclass('public.unsoaped') IS NOT NULL", &[])
        .await?
        .get::<_, bool>(0)
    {
        client.batch_execute(DOWN).await?;
    }
    client.batch_execute(UP).await?;
    client
        .batch_execute(include_str!(
            "../migrations/20261213010000_unsoaped_invalidation/up.sql"
        ))
        .await?;
    client
        .batch_execute(include_str!("fixtures/unsoaped.sql"))
        .await?;
    client
        .batch_execute(include_str!(
            "../migrations/20261214000000_invalidation_insert_time/up.sql"
        ))
        .await?;
    let transaction = client.transaction().await?;
    transaction
        .batch_execute("SELECT pg_sleep(0.01); DELETE FROM public.unsoaped WHERE FALSE")
        .await?;
    let fresh: bool = transaction
        .query_one(
            "SELECT EXISTS (SELECT FROM public.live_query_invalidations
             WHERE table_name = 'unsoaped' AND operation = 'DELETE' AND created_at > now())",
            &[],
        )
        .await?
        .get(0);
    assert!(fresh);
    transaction.rollback().await?;
    let db = Database::connect(&url, 2).await?;
    db.generate_unsoaped(2026, false).await?;
    let invalidations = client
        .query_one(
            "SELECT count(DISTINCT table_name) FROM public.live_query_invalidations
             WHERE schema_name='public' AND table_name IN ('unsoaped','unsoaped_player') AND operation='INSERT'",
            &[],
        )
        .await?;
    assert_eq!(invalidations.get::<_, i64>(0), 2);
    client
        .batch_execute("BEGIN; SELECT pg_advisory_xact_lock(1861284952, 2026)")
        .await?;
    db.generate_unsoaped(2026, false).await?;
    assert!(db.generate_unsoaped(2026, true).await.is_err());
    client.batch_execute("ROLLBACK").await?;
    client
        .batch_execute("SET ROLE zeepcentraal_graphql")
        .await?;
    let row=client.query_one("SELECT count(*),public.unsoaped_recap()->'stats'->'d'->>'1', public.unsoaped_recap(2026,76561198000000001)->'stats'->'d'->>'88',
 public.unsoaped_recap(2026,76561198000000023)->'stats'->'d'->>'170',
 has_table_privilege(current_user,'public.unsoaped','INSERT') FROM public.unsoaped_player",&[]).await?;
    assert_eq!(row.get::<_, i64>(0), 24);
    assert_eq!(
        serde_json::from_str::<serde_json::Value>(row.get(1))?,
        serde_json::json!([2, 1, 1, 3])
    );
    assert_eq!(
        serde_json::from_str::<serde_json::Value>(row.get(2))?,
        serde_json::json!([2, 1, 1, 1])
    );
    assert_eq!(
        serde_json::from_str::<serde_json::Value>(row.get(3))?,
        serde_json::json!([1])
    );
    assert!(!row.get::<_, bool>(4));
    let checks = client
        .query_one(
            "SELECT c->'21' = '[3,2,1]'
            AND racer->'98'->>0 = '76561198000000002'
            AND public.unsoaped_recap(2026,76561198031919228)->'stats'->'d'->'124' = '[1,null,null]' AND (c->'32'->>0)::numeric = 1.5
            AND abs((c->'13'->>2)::float8 * 3600 - 6) < 0.001
            AND racer->'151' = '[0,0,0,1]' AND NOT (racer ? '89') AND NOT (racer ? '112')
            AND creator->'124' = '[3,1,2]'
            AND creator->'128' = '[3,0,0,0,0,0,0,0,0,0,0,0,2]'
            AND creator->'138' = '[3]'
            AND creator->'151' = '[1,1,1,2]' AND (creator->'-73'->>0)::numeric = 21
            AND (creator->'142'->>2)::int = 1
         FROM (SELECT public.unsoaped_recap()->'stats'->'d' c,
            public.unsoaped_recap(2026,76561198000000001)->'stats'->'d' racer,
            public.unsoaped_recap(2026,76561198000000002)->'stats'->'d' creator) docs",
            &[],
        )
        .await?;
    assert!(checks.get::<_, bool>(0));
    client
        .batch_execute("RESET ROLE; UPDATE public.vote SET value=1")
        .await?;
    for (force, index) in [(false, 4), (true, 3)] {
        db.generate_unsoaped(2026, force).await?;
        let votes:serde_json::Value=serde_json::from_str(client.query_one("SELECT stats->'d'->>'148' FROM public.unsoaped_player WHERE steam_id=76561198000000002",&[]).await?.get(0))?;
        assert_eq!(votes[index], 1);
    }
    client
        .batch_execute(include_str!(
            "../migrations/20261213010000_unsoaped_invalidation/down.sql"
        ))
        .await?;
    client
        .batch_execute(include_str!(
            "../migrations/20261214000000_invalidation_insert_time/down.sql"
        ))
        .await?;
    client.batch_execute(DOWN).await?;
    Ok(())
}
