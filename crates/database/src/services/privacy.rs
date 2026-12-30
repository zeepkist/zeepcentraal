use super::*;
use diesel::sql_types::Jsonb;
use serde_json::Value;

#[derive(QueryableByName)]
struct Response {
    #[diesel(sql_type = Jsonb)]
    result: Value,
}

#[derive(QueryableByName)]
struct Active {
    #[diesel(sql_type = Bool)]
    active: bool,
}

#[derive(QueryableByName)]
pub struct Redaction {
    #[diesel(sql_type = Integer)]
    pub id_record: i32,
    #[diesel(sql_type = Text)]
    pub original_key: String,
    #[diesel(sql_type = Integer)]
    pub attempts: i32,
}

impl Database {
    pub async fn privacy_action(
        &self,
        target: i64,
        actor: i64,
        operation: &str,
        discord: Option<i64>,
    ) -> Result<Value> {
        let mut db = self.connection().await?;
        Ok(
            sql_query("SELECT zc_private.player_privacy($1,$2,$3,$4) AS result")
                .bind::<BigInt, _>(target)
                .bind::<BigInt, _>(actor)
                .bind::<Text, _>(operation)
                .bind::<Nullable<BigInt>, _>(discord)
                .get_result::<Response>(&mut db)
                .await?
                .result,
        )
    }

    pub async fn active_session(&self, steam: i64, token: &str) -> Result<bool> {
        let mut db = self.connection().await?;
        Ok(sql_query(
            r#"SELECT EXISTS(SELECT FROM public.auth a JOIN public."user" u ON u.id=a.id_user
            WHERE u.steam_id=$1 AND a.access_token=$2) AS active"#,
        )
        .bind::<BigInt, _>(steam)
        .bind::<Text, _>(token)
        .get_result::<Active>(&mut db)
        .await?
        .active)
    }

    pub async fn can_restore_name(&self, id: i32) -> Result<bool> {
        let mut db = self.connection().await?;
        Ok(sql_query(
            r#"SELECT EXISTS(SELECT FROM public."user"
               WHERE id=$1 AND NOT deleted AND steam_name='Player #' || id) AS active"#,
        )
        .bind::<Integer, _>(id)
        .get_result::<Active>(&mut db)
        .await?
        .active)
    }

    pub async fn restore_player_name(&self, steam: i64, name: &str) -> Result<()> {
        sql_query("SELECT zc_private.restore_player_name($1,$2)")
            .bind::<BigInt, _>(steam)
            .bind::<Text, _>(name)
            .execute(&mut self.connection().await?)
            .await?;
        Ok(())
    }

    pub async fn claim_redaction(&self) -> Result<Option<Redaction>> {
        Ok(sql_query(
            "UPDATE zc_private.privacy_ghost SET attempts=attempts+1, available_at=now()+interval '10 minutes'
             WHERE id_record=(SELECT id_record FROM zc_private.privacy_ghost
               WHERE status='pending' AND available_at<=now()
               ORDER BY available_at,id_record LIMIT 1 FOR UPDATE SKIP LOCKED)
             RETURNING id_record,original_key,attempts",
        )
        .get_result(&mut self.connection().await?)
        .await
        .optional()?)
    }

    pub async fn check_redaction(&self, job: &Redaction) -> Result<()> {
        let current = sql_query(
            "SELECT EXISTS(SELECT FROM zc_private.privacy_ghost g
               JOIN public.record_media m ON m.id_record=g.id_record AND m.ghost_url=g.original_key
               WHERE g.id_record=$1 AND g.attempts=$2 AND g.original_key=$3 AND g.status='pending'
                 AND g.available_at>now()
                 AND NOT EXISTS(SELECT FROM public.record_media WHERE ghost_url=$3 AND id_record<>$1)
             ) AS active",
        )
        .bind::<Integer, _>(job.id_record)
        .bind::<Integer, _>(job.attempts)
        .bind::<Text, _>(&job.original_key)
        .get_result::<Active>(&mut self.connection().await?)
        .await?;
        ensure!(current.active, "Expired lease, shared or changed ghost");
        Ok(())
    }

    pub async fn finish_redaction(&self, job: &Redaction, success: bool) -> Result<()> {
        let query = if success {
            "DELETE FROM zc_private.privacy_ghost WHERE id_record=$1 AND attempts=$2"
        } else {
            "UPDATE zc_private.privacy_ghost SET status=CASE WHEN attempts>=3 THEN 'failed' ELSE status END,
             available_at=now()+interval '1 minute' WHERE id_record=$1 AND attempts=$2"
        };
        sql_query(query)
            .bind::<Integer, _>(job.id_record)
            .bind::<Integer, _>(job.attempts)
            .execute(&mut self.connection().await?)
            .await?;
        Ok(())
    }
}
