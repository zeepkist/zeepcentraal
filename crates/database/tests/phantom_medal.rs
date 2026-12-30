use anyhow::{Result, ensure};

#[tokio::test]
#[ignore = "requires disposable local competitive_medal_test database"]
async fn phantom_qualification_awards_and_rollback() -> Result<()> {
    let url = std::env::var("ZC_TEST_DATABASE_URL")?;
    let parsed = url::Url::parse(&url)?;
    ensure!(
        parsed.host_str() == Some("127.0.0.1") && parsed.path() == "/competitive_medal_test",
        "Dedicated local medal database required"
    );
    let (mut client, connection) = tokio_postgres::connect(&url, tokio_postgres::NoTls).await?;
    tokio::spawn(async move { connection.await.expect("Phantom test connection") });
    let tx = client.transaction().await?;
    tx.batch_execute(include_str!("fixtures/competitive_medals.sql"))
        .await?;
    tx.batch_execute("CREATE TABLE public.zsl_level(id integer,id_level integer);
        CREATE TABLE public.zsl_level_result(id_level integer,id_user integer,id_record integer,time real);").await?;
    for sql in [
        include_str!("../migrations/20261112000000_competitive_medals/up.sql"),
        include_str!("../migrations/20261112010000_medal_times_on_level_items/up.sql"),
        include_str!("../migrations/20261112020000_zsl_result_medals/up.sql"),
        include_str!("../migrations/20261121010000_dirty_user_medal_counts/up.sql"),
        include_str!("../migrations/20261220010000_medal_rank_weights/up.sql"),
        "UPDATE public.level_item SET validation_time_apex=39,validation_time_expert=39.5 WHERE id=1",
        include_str!("../migrations/20261230010000_phantom_medal/up.sql"),
        include_str!("fixtures/phantom_medal.sql"),
        include_str!("../migrations/20261230010000_phantom_medal/down.sql"),
    ] {
        tx.batch_execute(sql).await?;
    }
    tx.batch_execute("DO $$ BEGIN ASSERT NOT EXISTS (SELECT FROM public.personal_best_global WHERE medal=6); END $$;").await?;
    tx.rollback().await?;
    Ok(())
}
