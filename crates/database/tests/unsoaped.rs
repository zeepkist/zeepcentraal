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
        serde_json::json!([2, 24, 1, 3])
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
    // Prior racer, creator and a player returning after a gap. Only two were active last year.
    let community = client
        .query_one(
            "SELECT stats->'d'->>'2', stats->'d'->'87'->>1, stats->'ranked'->0->>'UID'
             FROM public.unsoaped WHERE year = 2026",
            &[],
        )
        .await?;
    let growth: serde_json::Value = serde_json::from_str(community.get(0))?;
    assert_eq!(growth[0], 21);
    assert_eq!(growth[1], 3);
    assert_eq!(growth[2].as_f64(), Some(1100.0));
    assert_eq!(community.get::<_, &str>(1), "24");
    assert_eq!(community.get::<_, &str>(2), "1");
    let best = client
        .query_one(
            "SELECT public.unsoaped_recap(2026,76561198000000003)->'stats'->'d'->>'184'",
            &[],
        )
        .await?;
    let finishes: serde_json::Value = serde_json::from_str(best.get(0))?;
    assert_eq!(finishes.as_array().unwrap().len(), 30);
    assert_eq!(finishes[1], "2026-01-03");
    assert_eq!(finishes[5], 2);
    assert_eq!(finishes[6], 20);
    assert_eq!(finishes[11], "2026-01-02");
    assert_eq!(finishes[21], "2026-01-01");
    let checks = client
        .query_one(
            "SELECT c->'21' = '[3,2,1]'
            AND c->'25' = '[4,2,2]' AND creator->'134' = '[2,2,2,2]'
            AND racer->'98'->>0 = '76561198041027402'
            AND public.unsoaped_recap(2026,76561198031919228)->'stats'->'d'->'124' = '[1,null,null]' AND (c->'32'->>0)::numeric = 1.5
            AND abs((c->'13'->>2)::float8 * 3600 - 6) < 0.001
            AND racer->'151' = '[0,0,0,1]' AND NOT (racer ? '89') AND NOT (racer ? '112')
            AND c->'26'->-2 = '1.5' AND c->'26'->-1 = '3'
            AND c->'35' = '[1,1,1,1]'
            AND (c->'86'->>1)::numeric = 10000 AND (c->'86'->>3)::int = 30
            AND (racer->'102'->>2)::numeric = 20
            AND (creator->'137'->>2)::numeric = 1
            AND (creator->'-65'->>0)::numeric = 2
            AND creator->'124' = '[3,1,2]'
            AND creator->'128' = '[2,0,1,0,0,0,0,0,0,0,0,0,2]'
            AND creator->'138' = '[3]'
            AND creator->'151' = '[1,1,1,2]' AND (creator->'-73'->>0)::numeric = 21
            AND (creator->'142'->>2)::int = 1
         FROM (SELECT public.unsoaped_recap()->'stats'->'d' c,
            public.unsoaped_recap(2026,76561198000000001)->'stats'->'d' racer,
            public.unsoaped_recap(2026,76561198041027402)->'stats'->'d' creator) docs",
            &[],
        )
        .await?;
    assert!(checks.get::<_, bool>(0));
    client
        .batch_execute(
            "RESET ROLE; UPDATE public.vote SET value=1;
             -- Older level selected in both series. ZSL uses its own level ID.
             UPDATE public.level_item SET created_at = '2024-01-01' WHERE id_level = 6;
             INSERT INTO public.zsl_level (id, id_round, id_level) OVERRIDING SYSTEM VALUE VALUES (91, 1, 6);
             INSERT INTO public.track_tournament (id, type, slug, id_level, start_at, end_at, points_version)
             OVERRIDING SYSTEM VALUE VALUES
                (91, 2, '2026-06-01', 6, '2026-06-01Z', '2026-06-02Z', 1),
                (92, 1, '2025-06', 6, '2025-06-01Z', '2025-07-01Z', 1);
             INSERT INTO public.level_points_history (id_level, points, rating, modifier_length,
                 modifier_evidence, modifier_quality, modifier_rating, date_created)
             VALUES (1, 17, 1, 1, 1, 1, 1, '2026-10-01 00:00:00+00'),
                    (1, 99, 1, 1, 1, 1, 1, '2027-01-01 00:00:00+00');
             -- Both creators use only block 1. Level 1 appears in two uploads.
             UPDATE public.level_metadata SET publicly_visible = FALSE WHERE id_level = 2;
             INSERT INTO public.level_metadata (id_level, amount_blocks, amount_checkpoints,
                 amount_finishes, type_ground, type_skybox, publicly_visible, blocks)
             SELECT 4, amount_blocks, amount_checkpoints, amount_finishes, type_ground,
                 type_skybox, TRUE, blocks FROM public.level_metadata WHERE id_level = 1",
        )
        .await?;
    for (force, index) in [(false, 4), (true, 3)] {
        db.generate_unsoaped(2026, force).await?;
        let votes:serde_json::Value=serde_json::from_str(client.query_one("SELECT stats->'d'->>'148' FROM public.unsoaped_player WHERE steam_id=76561198041027402",&[]).await?.get(0))?;
        assert_eq!(votes[index], 1);
    }
    let points: i32 = client
        .query_one(
            "SELECT (public.unsoaped_recap()->'stats'->'d'->'86'->>3)::int",
            &[],
        )
        .await?
        .get(0);
    assert_eq!(points, 17);
    let selected: bool = client
        .query_one(
            "SELECT stats->'d'->'131' @> jsonb_build_array(repeat('6', 32),
                '/totd/2026-06-01,/super-league/season-1/round-1/level-91')
             FROM public.unsoaped_player WHERE steam_id = 76561198041027402 AND year = 2026",
            &[],
        )
        .await?
        .get(0);
    assert!(selected);
    let ratios: i64 = client
        .query_one(
            "SELECT count(*) FROM public.unsoaped_player
             WHERE (stats->'d'->'137'->>2)::numeric = 1",
            &[],
        )
        .await?
        .get(0);
    assert_eq!(ratios, 2);
    client
        .batch_execute(
            "UPDATE public.level_metadata SET blocks = '[{\"Id\":1,\"Paints\":[1,1,1,2]}]' WHERE id_level = 1;
             UPDATE public.level_metadata SET publicly_visible = TRUE,
                 blocks = '[{\"i\":1,\"d\":{\"n\":{\"p0\":1,\"p1\":1,\"p2\":1,\"p3\":2}}}]'
                 WHERE id_level = 2;
             UPDATE public.level_metadata SET publicly_visible = FALSE WHERE id_level = 4;
             INSERT INTO public.workshop_item (workshop_id, author_id, name, image_url, created_at, publicly_visible)
                 VALUES (7, 76561198000000001, 'Shared level', '', '2026-01-01', TRUE);
             INSERT INTO public.level_item (id_level, workshop_id, author_id, name, image_url, file_author, file_uid,
                 validation_time_author, validation_time_gold, validation_time_silver, validation_time_bronze,
                 validation_time_expert, validation_time_apex, deleted, publicly_visible, created_at, updated_at, date_created)
             SELECT id_level, 7, 76561198000000001, name, image_url, file_author, file_uid,
                 validation_time_author, validation_time_gold, validation_time_silver, validation_time_bronze,
                 validation_time_expert, validation_time_apex, FALSE, TRUE, created_at, updated_at, date_created
             FROM public.level_item WHERE id_level = 1 AND workshop_id = 1",
        )
        .await?;
    db.generate_unsoaped(2026, true).await?;
    let paint_counts: bool = client
        .query_one(
            "SELECT c->'26'->0 = '1' AND c->'26'->2 = '2'
             AND c->'31' = '[1,1,2,1,2,2]'
             AND c->'30' = '[1,50.0000,2,50.0000,2]'
             AND creator->'141' = '[\"b1p1\",2]'
             AND creator->'139' = '[\"p1\",50]'
             AND creator->'140' = '[1,50.0000,2,50.0000,2]'
             AND shared->'141' = '[\"b1p1\",1]'
             AND shared->'133'->2 = '1'
             AND shared->'140' = '[1,50.0000,2,50.0000,2]'
             FROM (SELECT public.unsoaped_recap()->'stats'->'d' c,
                 public.unsoaped_recap(2026,76561198041027402)->'stats'->'d' creator,
                 public.unsoaped_recap(2026,76561198000000001)->'stats'->'d' shared) docs",
            &[],
        )
        .await?
        .get(0);
    assert!(
        paint_counts,
        "paint counts must deduplicate slots and shared levels"
    );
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
