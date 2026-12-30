#[path = "support/no_storage.rs"]
mod no_storage;
#[path = "support/ghost_validation.rs"]
mod support;

use anyhow::{Result, ensure};
use axum::{
    body::{Body, to_bytes},
    http::{Request, StatusCode},
};
use std::sync::Arc;
use tower::ServiceExt;
use zc_core::jwt::Provider;

#[tokio::test]
#[ignore = "requires an empty local user_colour_test database"]
async fn only_active_gtr_players_can_update_their_own_colour() -> Result<()> {
    let url = std::env::var("ZC_TEST_DATABASE_URL")?;
    let parsed = url::Url::parse(&url)?;
    ensure!(parsed.host_str() == Some("127.0.0.1") && parsed.path() == "/user_colour_test");
    let (db, connection) = tokio_postgres::connect(&url, tokio_postgres::NoTls).await?;
    tokio::spawn(connection);
    db.batch_execute(
        r#"
        CREATE TABLE public."user" (id serial PRIMARY KEY, steam_id bigint UNIQUE, steam_name varchar, date_created timestamptz,
            discord_id bigint, banned bool DEFAULT false, date_updated timestamptz);
        CREATE TABLE public.auth (id_user int, access_token text);
        INSERT INTO public."user"(steam_id) VALUES (42),(43);
    "#,
    )
    .await?;
    db.batch_execute(include_str!(
        "../../database/migrations/20261230000000_user_colour/up.sql"
    ))
    .await?;
    let state = support::state(&url, Arc::new(no_storage::NoStorage), false)?;
    let token = state
        .config
        .jwt
        .issue(Provider::Gtr, "42", None)?
        .access_token;
    let login = state.database.upsert_user(42, "Player").await?;
    assert_eq!(login.colour, "ffffffff");
    let app = zc_server::app::router(state.clone())?;
    let post = |body: &'static str| {
        app.clone().oneshot(
            Request::post("/user/updateColour")
                .header("Authorization", format!("Bearer {token}"))
                .header("Content-Type", "application/json")
                .body(Body::from(body))
                .unwrap(),
        )
    };
    assert_eq!(post("{}").await?.status(), StatusCode::UNAUTHORIZED);
    db.execute("INSERT INTO public.auth VALUES (1,$1)", &[&token])
        .await?;
    for body in [
        r#"{"Colour":"00AbCD80","SteamId":"43"}"#,
        "{}",
        r#"{"Colour":false}"#,
        r#"{"Colour":"00abcd80"}"#,
    ] {
        let response = post(body).await?;
        assert_eq!(response.status(), StatusCode::OK);
        assert!(to_bytes(response.into_body(), 1024).await?.is_empty());
    }
    let login = state.database.upsert_user(42, "Player").await?;
    assert_eq!(login.colour, "00abcd80");
    db.execute(r#"UPDATE public."user" SET banned=true WHERE id=1"#, &[])
        .await?;
    assert_eq!(
        post(r#"{"Colour":"aaaaaaaa"}"#).await?.status(),
        StatusCode::UNAUTHORIZED
    );
    let rows = db
        .query(r#"SELECT colour FROM public."user" ORDER BY id"#, &[])
        .await?;
    assert_eq!(rows[0].get::<_, String>(0), "00abcd80");
    assert_eq!(rows[1].get::<_, String>(0), "ffffffff");
    db.batch_execute(include_str!(
        "../../database/migrations/20261230000000_user_colour/down.sql"
    ))
    .await?;
    db.batch_execute(r#"DROP TABLE public.auth, public."user""#)
        .await?;
    Ok(())
}
