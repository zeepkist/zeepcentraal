use crate::Database;
use anyhow::{Result, ensure};
use diesel::{
    QueryableByName, sql_query,
    sql_types::{BigInt, Bool, SmallInt},
};
use diesel_async::{AsyncConnection, RunQueryDsl, SimpleAsyncConnection};

#[derive(QueryableByName)]
struct Claim {
    #[diesel(sql_type = Bool)]
    acquired: bool,
}

#[derive(QueryableByName)]
struct Batch {
    #[diesel(sql_type = BigInt)]
    cursor: i64,
    #[diesel(sql_type = BigInt)]
    size: i64,
    #[diesel(sql_type = BigInt)]
    bytes: i64,
}

impl Database {
    /// Aggregate once per edition. No raw runs or level geometry enter the worker.
    pub async fn generate_unsoaped(&self, year: i16, regenerate: bool) -> Result<()> {
        ensure!((2000..9999).contains(&year), "Invalid recap year");
        let mut connection = self.connection().await?;
        let started = std::time::Instant::now();
        let result = connection
            .transaction::<_, anyhow::Error, _>(async move |conn| {
                conn.batch_execute(include_str!("../queries/unsoaped/settings.sql"))
                    .await?;
                let claim = sql_query(include_str!("../queries/unsoaped/claim.sql"))
                    .bind::<SmallInt, _>(year)
                    .bind::<Bool, _>(regenerate)
                    .get_result::<Claim>(conn)
                    .await?;
                if !claim.acquired {
                    ensure!(!regenerate, "Recap generation already running for {year}");
                    return Ok(None);
                }
                if regenerate {
                    for statement in [
                        "DELETE FROM public.unsoaped_player WHERE year=$1",
                        "DELETE FROM public.unsoaped WHERE year=$1",
                    ] {
                        sql_query(statement)
                            .bind::<SmallInt, _>(year)
                            .execute(conn)
                            .await?;
                    }
                }
                sql_query(include_str!("../queries/unsoaped/period.sql"))
                    .bind::<SmallInt, _>(year)
                    .execute(conn)
                    .await?;
                for stage in [
                    include_str!("../queries/unsoaped/racing.sql"),
                    include_str!("../queries/unsoaped/driving.sql"),
                    include_str!("../queries/unsoaped/building.sql"),
                    include_str!("../queries/unsoaped/events.sql"),
                    include_str!("../queries/unsoaped/track_seasons.sql"),
                    include_str!("../queries/unsoaped/highlights.sql"),
                    include_str!("../queries/unsoaped/awards.sql"),
                ] {
                    conn.batch_execute(stage).await?;
                }
                let mut cursor = -1_i64;
                let mut count = 0;
                let mut bytes = 0;
                loop {
                    let batch = sql_query(include_str!("../queries/unsoaped/batch.sql"))
                        .bind::<BigInt, _>(cursor)
                        .bind::<SmallInt, _>(year)
                        .get_result::<Batch>(conn)
                        .await?;
                    if batch.size == 0 {
                        break;
                    }
                    ensure!(batch.cursor > cursor, "Recap cursor stalled");
                    cursor = batch.cursor;
                    count += batch.size;
                    bytes += batch.bytes;
                    tracing::debug!(year, count, "Unsoaped batch written");
                }
                ensure!(count > 0, "Missing community recap");
                Ok(Some((count - 1, bytes)))
            })
            .await?;
        if let Some((players, bytes)) = result {
            tracing::info!(
                year,
                players,
                bytes,
                elapsed_ms = started.elapsed().as_millis() as u64,
                "Unsoaped published"
            );
        }
        Ok(())
    }
}
