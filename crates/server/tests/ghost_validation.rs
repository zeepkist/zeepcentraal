const SET_ROLE_USER: &str = include_str!("fixtures/ghost_validation/set_role_user.sql");
const SET_ADVENTURE_LEVEL: &str = include_str!("fixtures/ghost_validation/set_adventure_level.sql");

#[path = "support/ghost_validation.rs"]
mod support;

use anyhow::{Context, Result, bail, ensure};
use async_trait::async_trait;
use axum::{
    Router,
    body::{Body, to_bytes},
    http::{Request, StatusCode},
};
use base64::Engine;
use serde_json::{Value, json};
use std::sync::{
    Arc, Mutex,
    atomic::{AtomicBool, AtomicUsize, Ordering},
};
use tower::ServiceExt;
use zc_core::{
    jwt::Provider,
    object_storage::{DownloadConstraints, ObjectStorage},
};

#[derive(Default)]
struct Storage {
    failing: AtomicBool,
    uploads: AtomicUsize,
    downloads: AtomicUsize,
    download_failing: AtomicBool,
    bytes: Mutex<Vec<u8>>,
}
#[async_trait]
impl ObjectStorage for Storage {
    async fn upload(&self, _: &str, bytes: Vec<u8>, _: &str) -> Result<()> {
        self.uploads.fetch_add(1, Ordering::SeqCst);
        if self.failing.load(Ordering::SeqCst) {
            bail!("fixture storage failure");
        }
        *self.bytes.lock().unwrap() = bytes;
        Ok(())
    }
    async fn download(&self, _: &str, _: DownloadConstraints<'_>) -> Result<Vec<u8>> {
        self.downloads.fetch_add(1, Ordering::SeqCst);
        if self.download_failing.load(Ordering::SeqCst) {
            bail!("fixture download unavailable");
        }
        Ok(self.bytes.lock().unwrap().clone())
    }
    async fn delete(&self, _: &str) -> Result<()> {
        bail!("Acceptance must not clean up objects");
    }
}
async fn request(
    app: &Router,
    method: &str,
    path: &str,
    token: &str,
    body: Value,
) -> Result<(StatusCode, Value)> {
    let response = app
        .clone()
        .oneshot(
            Request::builder()
                .method(method)
                .uri(path)
                .header("Authorization", format!("Bearer {token}"))
                .header("Content-Type", "application/json")
                .body(if method == "GET" {
                    Body::empty()
                } else {
                    Body::from(serde_json::to_vec(&body)?)
                })?,
        )
        .await?;
    let status = response.status();
    let bytes = to_bytes(response.into_body(), 2_000_000).await?;
    Ok((
        status,
        if bytes.is_empty() {
            Value::Null
        } else {
            serde_json::from_slice(&bytes)?
        },
    ))
}

#[tokio::test]
async fn service_token_cannot_recover_timing_failures() -> Result<()> {
    zc_core::environment::initialize()?;
    let state = support::state(
        "postgres://fake:fake@127.0.0.1:1/unused",
        Arc::new(Storage::default()),
        false,
    )?;
    let gtr = state
        .config
        .jwt
        .issue(Provider::Gtr, "42", None)?
        .access_token;
    let app = zc_server::app::router(state)?;
    assert_eq!(request(&app,"POST","/job/trigger","fake",json!({"Task":"auditRecordGhosts","Options":{"recoverTimingFailures":true,"idRecord":4107620}})).await?.0,StatusCode::BAD_REQUEST);
    assert_eq!(
        request(
            &app,
            "POST",
            "/admin/ghost-validation/audit",
            &gtr,
            json!({"recoverTimingFailures":true})
        )
        .await?
        .0,
        StatusCode::FORBIDDEN
    );
    Ok(())
}

#[tokio::test]
#[ignore = "requires fresh isolated ghost_driving_http_test with ghost validation and driving migrations"]
async fn v9_submission_stores_driving_statistics() -> Result<()> {
    zc_core::environment::initialize()?;
    let url = zc_core::environment::var("ZC_TEST_DATABASE_URL")?;
    let parsed = url::Url::parse(&url)?;
    ensure!(
        parsed.host_str() == Some("127.0.0.1") && parsed.path() == "/ghost_driving_http_test",
        "Dedicated local fixture DB required"
    );
    let state = support::state(&url, Arc::new(Storage::default()), true)?;
    let user = state.database.get_or_insert_user(42).await?;
    let pair = state.config.jwt.issue(Provider::Gtr, "42", None)?;
    state
        .database
        .insert_auth(zc_database::services::AuthRecord {
            id_user: user.id,
            access_token: &pair.access_token,
            access_token_expiry: pair.access_token_expiry,
            refresh_token: &pair.refresh_token,
            refresh_token_expiry: pair.refresh_token_expiry,
            provider: "gtr",
        })
        .await?;
    let token = pair.access_token;
    let (client, connection) = tokio_postgres::connect(&url, tokio_postgres::NoTls).await?;
    tokio::spawn(async move { connection.await.expect("fixture connection") });
    let hash = "A".repeat(32);
    let level: i32 = client
        .query_one(
            include_str!("fixtures/ghost_validation/insert_level.sql"),
            &[&hash],
        )
        .await?
        .get(0);
    client.execute(SET_ADVENTURE_LEVEL, &[&level]).await?;
    let fixture: Value =
        serde_json::from_str(include_str!("../../../test/fixtures/ghost-v9.json"))?;
    let bytes = hex::decode(fixture["lzmaHex"].as_str().unwrap())?;
    let body = json!({"Level":"fixture-legacy","Hash":hash,"Time":1.22,"Splits":[],"Speeds":[],"GameVersion":"18.2","ModVersion":"99.0.0","GhostData":base64::engine::general_purpose::STANDARD.encode(&bytes)});
    let app = zc_server::app::router(state.clone())?;
    assert_eq!(
        request(&app, "POST", "/record/submit", &token, body).await?,
        (StatusCode::OK, Value::Null)
    );
    let query = include_str!("fixtures/ghost_validation/select_driving.sql");
    let row = client.query_one(query, &[]).await?;
    use zc_core::ghosts::InputDevice;
    assert_eq!(
        row.get::<_, i32>(1),
        (InputDevice::KEYBOARD | InputDevice::CONTROLLER).bits()
    );
    assert_eq!(row.get::<_, String>(2), "1.0000");
    assert_eq!(row.get::<_, Option<bool>>(3), None);
    for column in 4..8 {
        assert_eq!(row.get::<_, Option<String>>(column), None);
    }
    let stats = zc_core::ghosts::parse_ghost_statistics(&bytes)?;
    state
        .database
        .upsert_record_statistics(row.get(0), &stats)
        .await?;
    let rebuilt = client.query_one(query, &[]).await?;
    assert_eq!(
        rebuilt.get::<_, i32>(1),
        (InputDevice::KEYBOARD | InputDevice::CONTROLLER).bits()
    );
    assert_eq!(rebuilt.get::<_, String>(2), "1.0000");
    assert_eq!(rebuilt.get::<_, Option<bool>>(3), None);

    let mut ghost = zc_core::ghosts::parse_ghost(&bytes)?;
    for (mask, keyboard, afk) in [
        (InputDevice::empty(), 0.0, true),
        (InputDevice::KEYBOARD, 1.0, false),
    ] {
        ghost.metadata.device_type = Some(mask);
        ghost.frames[0].device_type = (!mask.is_empty()).then_some(mask);
        let stats = zc_core::ghosts::record_statistics(&ghost);
        state
            .database
            .upsert_record_statistics(row.get(0), &stats)
            .await?;
        let updated = client.query_one(query, &[]).await?;
        assert_eq!(updated.get::<_, bool>(3), afk);
        assert_eq!(updated.get::<_, String>(4), format!("{keyboard:.4}"));
        for column in 5..8 {
            assert_eq!(updated.get::<_, String>(column), "0.0000");
        }
    }
    Ok(())
}

#[tokio::test]
#[ignore = "requires fresh isolated ghost_validation_http_test with fixture, validation migration, and user-role migration"]
async fn durable_acceptance_retries_identity_and_private_admin_evidence() -> Result<()> {
    zc_core::environment::initialize()?;
    let url = zc_core::environment::var("ZC_TEST_DATABASE_URL")?;
    let parsed = url::Url::parse(&url)?;
    ensure!(
        parsed.host_str() == Some("127.0.0.1")
            && matches!(
                parsed.path(),
                "/ghost_validation_http_test"
                    | "/ghost_validation_legacy_http_test"
                    | "/ghost_validation_legacy_http_test_2"
                    | "/ghost_validation_discord_http_test"
                    | "/ghost_validation_mutable_http_test"
                    | "/ghost_validation_incremental_http_test"
                    | "/ghost_validation_batch_http_test"
            ),
        "Dedicated local fixture DB required"
    );
    let storage = Arc::new(Storage::default());
    storage.failing.store(true, Ordering::SeqCst);
    let state = support::state(&url, storage.clone(), true)?;
    let user = state.database.get_or_insert_user(42).await?;
    state.database.get_or_insert_user(43).await?;
    let token = state
        .config
        .jwt
        .issue(Provider::Gtr, "42", None)?
        .access_token;
    let steam = state
        .config
        .jwt
        .issue(Provider::Steam, "42", None)?
        .access_token;
    let other = state
        .config
        .jwt
        .issue(Provider::Gtr, "43", None)?
        .access_token;
    let discord = state
        .config
        .jwt
        .issue(Provider::Discord, "42", Some("1234"))?
        .access_token;
    let app = zc_server::app::router(state.clone())?;
    let fixture: Value =
        serde_json::from_str(include_str!("../../../test/fixtures/ghost-v8.json"))?;
    let bytes = hex::decode(fixture["lzmaHex"].as_str().unwrap())?;
    let body = json!({"Level":"fixture-legacy","Hash":"A".repeat(32),"Time":1.22,"Splits":[],"Speeds":[],"GameVersion":"18.2","ModVersion":"99.0.0","GhostData":base64::engine::general_purpose::STANDARD.encode(&bytes)});
    let (client, connection) = tokio_postgres::connect(&url, tokio_postgres::NoTls).await?;
    tokio::spawn(async move { connection.await.expect("fixture connection") });
    assert_eq!(
        request(&app, "GET", "/admin/ghost-validation", &steam, Value::Null)
            .await?
            .0,
        StatusCode::FORBIDDEN
    );
    for unauthorized in [&token, &steam, &discord] {
        assert_eq!(
            request(
                &app,
                "POST",
                "/admin/ghost-validation/audit",
                unauthorized,
                json!({"recoverTimingFailures":true,"idRecord":4107620})
            )
            .await?
            .0,
            StatusCode::FORBIDDEN
        );
    }
    client.execute(SET_ROLE_USER, &[&user.id]).await?;
    let counts = || async {
        Ok::<_, anyhow::Error>(
            client
                .query_one(
                    include_str!("fixtures/ghost_validation/select_record.sql"),
                    &[],
                )
                .await?,
        )
    };
    // Classification comes from trusted catalog, never from missing WorkshopId.
    let rejected = request(&app, "POST", "/record/submit", &token, body.clone()).await?;
    assert_eq!(rejected.0, StatusCode::BAD_REQUEST);
    assert_eq!(rejected.1["errorCode"], zc_server::problem::LEVEL_NOT_FOUND);
    assert_eq!(storage.uploads.load(Ordering::SeqCst), 0);
    let trusted: i32 = client
        .query_one(
            include_str!("fixtures/ghost_validation/insert_level.sql"),
            &[&"A".repeat(32)],
        )
        .await?
        .get(0);
    assert_eq!(
        request(&app, "POST", "/record/submit", &token, body.clone())
            .await?
            .0,
        StatusCode::BAD_REQUEST
    );
    assert!(
        !client
            .query_one(
                include_str!("fixtures/ghost_validation/select_adventure_level.sql"),
                &[&trusted]
            )
            .await?
            .get::<_, bool>(0)
    );
    client.execute(SET_ADVENTURE_LEVEL, &[&trusted]).await?;
    let failed = request(&app, "POST", "/record/submit", &token, body.clone()).await?;
    assert_eq!(failed.0, StatusCode::SERVICE_UNAVAILABLE);
    let row = counts().await?;
    assert_eq!(
        (
            row.get::<_, i64>(0),
            row.get::<_, i64>(1),
            row.get::<_, i64>(2)
        ),
        (0, 0, 0)
    );
    storage.failing.store(false, Ordering::SeqCst);
    assert_eq!(
        request(&app, "POST", "/record/submit", &token, body.clone()).await?,
        (StatusCode::OK, Value::Null)
    );
    assert_eq!(*storage.bytes.lock().unwrap(), bytes);
    assert_eq!(
        request(&app, "POST", "/record/submit", &token, body.clone()).await?,
        (StatusCode::OK, Value::Null)
    );
    assert_eq!(storage.uploads.load(Ordering::SeqCst), 2);
    let mut changed = body.clone();
    changed["Time"] = json!(1.24);
    let rejection = request(&app, "POST", "/record/submit", &token, changed).await?;
    assert_eq!(rejection.0, StatusCode::BAD_REQUEST);
    assert_eq!(rejection.1["errorCode"], 20);
    let rejection = request(&app, "POST", "/record/submit", &other, body.clone()).await?;
    assert_eq!(rejection.0, StatusCode::BAD_REQUEST);
    assert_eq!(rejection.1["errorCode"], 20);
    assert_eq!(storage.uploads.load(Ordering::SeqCst), 2);
    let row = counts().await?;
    assert_eq!(
        (
            row.get::<_, i64>(0),
            row.get::<_, i64>(1),
            row.get::<_, i64>(2)
        ),
        (1, 1, 1)
    );
    assert_eq!(
        client
            .query_one(
                include_str!("fixtures/ghost_validation/count_record_validation.sql"),
                &[]
            )
            .await?
            .get::<_, i64>(0),
        1
    );
    let record: i32 = client
        .query_one(
            include_str!("fixtures/ghost_validation/select_id_record.sql"),
            &[&user.id],
        )
        .await?
        .get(0);
    let path = format!("/admin/ghost-validation/records/{record}");
    assert_eq!(
        request(&app, "GET", &path, &other, Value::Null).await?.0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        request(&app, "GET", &path, &discord, Value::Null).await?.0,
        StatusCode::OK
    );
    for route in [
        path.as_str(),
        "/admin/ghost-validation?after=0&status=fail&history=false",
    ] {
        assert_eq!(
            request(&app, "GET", route, &discord, Value::Null).await?.0,
            StatusCode::OK
        );
    }
    assert_eq!(
        request(&app, "GET", &path, &token, Value::Null).await?.0,
        StatusCode::FORBIDDEN
    );
    let wrong_discord = state
        .config
        .jwt
        .issue(Provider::Discord, "43", Some("5678"))?
        .access_token;
    assert_eq!(
        request(&app, "GET", &path, &wrong_discord, Value::Null)
            .await?
            .0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        request(&app, "GET", &path, "forged", Value::Null).await?.0,
        StatusCode::UNAUTHORIZED
    );
    let review = request(&app, "GET", &path, &steam, Value::Null).await?;
    assert_eq!(review.0, StatusCode::OK);
    assert_eq!(review.1["attempts"][0]["status"], "uncertain");
    client
        .execute(
            include_str!("fixtures/ghost_validation/set_banned_user.sql"),
            &[&user.id],
        )
        .await?;
    assert_eq!(
        request(&app, "GET", &path, &steam, Value::Null).await?.0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        request(&app, "GET", &path, &discord, Value::Null).await?.0,
        StatusCode::FORBIDDEN
    );
    client
        .execute(
            include_str!("fixtures/ghost_validation/set_banned_user_by_id.sql"),
            &[&user.id],
        )
        .await?;
    assert_eq!(
        request(&app, "GET", &path, &steam, Value::Null).await?.0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        request(&app, "GET", &path, &discord, Value::Null).await?.0,
        StatusCode::FORBIDDEN
    );
    client.execute(SET_ROLE_USER, &[&user.id]).await?;
    let ghost = request(&app, "GET", &format!("{path}/ghost"), &steam, Value::Null).await?;
    assert_eq!(ghost.0, StatusCode::OK);
    assert_eq!(
        base64::engine::general_purpose::STANDARD.decode(ghost.1["ghost"].as_str().unwrap())?,
        bytes
    );
    let observe = support::state(&url, storage.clone(), false)?;
    let observe = zc_server::app::router(observe)?;
    assert_eq!(
        request(&observe, "POST", "/record/submit", &other, body)
            .await?
            .0,
        StatusCode::OK
    );
    assert_eq!(
        client
            .query_one(
                include_str!("fixtures/ghost_validation/select_status_record_validation.sql"),
                &[&user.id]
            )
            .await?
            .get::<_, String>(0),
        "fail"
    );
    let auditor = zc_jobs::ghost_audit::GhostAuditService::new(
        state.database.clone(),
        state.queue.clone(),
        storage.clone(),
    );
    let eligibility = || async {
        Ok::<_, anyhow::Error>(
            client
                .query_one(
                    include_str!("fixtures/ghost_validation/select_record_2.sql"),
                    &[],
                )
                .await?
                .get::<_, String>(0),
        )
    };
    // Missing geometry never downloads ghosts. Real storage outages remain retryable.
    let blocks = json!([]);
    let hash = zc_core::levels::calculate_json_level_xxhash(&json!({"blox":blocks}).to_string())?;
    let candidate = state
        .database
        .resolve_submission_level("fixture-candidate", &hash, false)
        .await?
        .context("fixture level")?;
    let assigned = state.database.audit_record(record).await?.unwrap().id_level;
    client
        .execute(
            include_str!("fixtures/ghost_validation/insert_level_metadata.sql"),
            &[&candidate.id, &blocks.to_string()],
        )
        .await?;
    for level in [assigned, candidate.id] {
        client
            .execute(
                include_str!("fixtures/ghost_validation/insert_level_item.sql"),
                &[&level],
            )
            .await?;
    }
    let retry_record: i32 = client
        .query_one(
            include_str!("fixtures/ghost_validation/insert_record.sql"),
            &[&user.id, &candidate.id],
        )
        .await?
        .get(0);
    client
        .execute(
            include_str!("fixtures/ghost_validation/insert_record_media.sql"),
            &[&retry_record],
        )
        .await?;
    let before = eligibility().await?;
    let mut old_candidate = zc_core::ghost_validation::ValidationReport::failed("invalid_splits");
    old_candidate.validator_version = "geometry-6".into();
    state
        .database
        .save_record_validation(record, None, &old_candidate)
        .await?;
    let comparison_path = format!("{path}/compare");
    let unchanged = state.database.record_validation_attempts(record).await?;
    for level in [assigned, candidate.id] {
        for credential in [&steam, &discord] {
            let (status, result) = request(
                &app,
                "POST",
                &comparison_path,
                credential,
                json!({"idLevel":level}),
            )
            .await?;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(result["report"]["comparison"], true);
        }
    }
    assert_eq!(
        request(
            &app,
            "POST",
            &comparison_path,
            &steam,
            json!({"idLevel":i32::MAX})
        )
        .await?
        .0,
        StatusCode::BAD_REQUEST
    );
    assert_eq!(
        request(
            &app,
            "POST",
            &comparison_path,
            &other,
            json!({"idLevel":candidate.id})
        )
        .await?
        .0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        state.database.record_validation_attempts(record).await?,
        unchanged,
        "comparisons must not persist"
    );
    storage.download_failing.store(true, Ordering::SeqCst);
    assert_eq!(
        request(
            &app,
            "POST",
            &comparison_path,
            &steam,
            json!({"idLevel":candidate.id})
        )
        .await?
        .0,
        StatusCode::SERVICE_UNAVAILABLE
    );
    assert_eq!(
        state.database.record_validation_attempts(record).await?,
        unchanged
    );

    let downloads = storage.downloads.load(Ordering::SeqCst);
    auditor
        .validate_record_ghost(&json!({"idRecord":record}))
        .await?;
    assert_eq!(storage.downloads.load(Ordering::SeqCst), downloads);
    let attempts = state.database.record_validation_attempts(record).await?;
    assert_eq!(attempts[0]["status"], "uncertain");
    assert_eq!(attempts[0]["report"]["reasons"][0], "missing_snapshot");
    assert!(
        state
            .database
            .admin_validations(0, Some(record), Some("fail"), &json!({}))
            .await?
            .is_empty()
    );
    assert_eq!(
        state
            .database
            .audit_record_ids(&json!({"idRecord":record,"reasons":["invalid_splits"]}))
            .await?,
        Vec::<i32>::new()
    );
    assert!(
        auditor
            .validate_record_ghost(&json!({"idRecord":retry_record}))
            .await
            .is_err()
    );
    assert_eq!(
        state
            .database
            .record_validation_attempts(retry_record)
            .await?[0]["report"]["reasons"][0],
        "ghost_storage_unavailable"
    );
    let downloads = storage.downloads.load(Ordering::SeqCst);
    auditor
        .validate_record_ghost(&json!({"idRecord":retry_record}))
        .await?;
    assert_eq!(
        storage.downloads.load(Ordering::SeqCst),
        downloads,
        "ordinary audit skips unchanged storage failures"
    );
    assert!(
        auditor
            .validate_record_ghost_attempt(&json!({"idRecord":retry_record}), 2)
            .await
            .is_err()
    );
    assert_eq!(storage.downloads.load(Ordering::SeqCst), downloads + 1);
    storage.download_failing.store(false, Ordering::SeqCst);
    auditor
        .validate_record_ghost_attempt(&json!({"idRecord":retry_record}), 3)
        .await?;
    auditor
        .validate_record_ghost(&json!({"idRecord":record}))
        .await?;
    auditor
        .validate_record_ghost(&json!({"idRecord":record}))
        .await?;
    assert_eq!(
        eligibility().await?,
        before,
        "audits must preserve dates, associations, times and leaderboard eligibility"
    );
    let historical: i32 = client
        .query_one(
            include_str!("fixtures/ghost_validation/select_id_level_record.sql"),
            &[&record],
        )
        .await?
        .get(0);
    client
        .execute(
            include_str!("fixtures/ghost_validation/insert_record_2.sql"),
            &[&user.id, &historical],
        )
        .await?;
    let mut filter =
        json!({"idLevel":historical,"from":"2020-01-01T00:00:00Z","to":"2090-01-01T00:00:00Z"});
    let mut all = Vec::new();
    loop {
        let page = state.database.audit_record_ids(&filter).await?;
        assert!(page.len() <= 100);
        if page.is_empty() {
            break;
        }
        let last = *page.last().unwrap();
        assert!(page.windows(2).all(|pair| pair[0] < pair[1]));
        all.extend(page);
        filter["afterId"] = json!(last);
    }
    assert_eq!(all.len(), 206);
    assert!(
        all.windows(2).all(|pair| pair[0] < pair[1]),
        "continuations cannot duplicate or omit records"
    );
    let missing = *all.last().unwrap();
    let legacy = state.database.audit_record(missing).await?.unwrap();
    assert!(legacy.splits.is_empty() && legacy.speeds.is_empty());
    let before_missing = eligibility().await?;
    auditor
        .validate_record_ghost(&json!({"idRecord":missing}))
        .await?;
    assert_eq!(
        state.database.record_validation_attempts(missing).await?[0]["report"]["reasons"][0],
        "missing_ghost"
    );
    assert_eq!(
        state.database.record_validation_attempts(missing).await?[0]["status"],
        "fail"
    );
    assert_eq!(eligibility().await?, before_missing);
    client
        .execute(
            include_str!("fixtures/ghost_validation/insert_record_media_2.sql"),
            &[&missing],
        )
        .await?;
    auditor
        .validate_record_ghost(&json!({"idRecord":missing}))
        .await?;
    let (status, current) = request(
        &app,
        "GET",
        &format!("/admin/ghost-validation?record={missing}&status=fail"),
        &steam,
        Value::Null,
    )
    .await?;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(current["attempts"].as_array().unwrap().len(), 1);
    let (status, history) = request(
        &app,
        "GET",
        &format!("/admin/ghost-validation?record={missing}&history=true&status=fail"),
        &steam,
        Value::Null,
    )
    .await?;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(history, current);
    Ok(())
}

#[tokio::test]
#[ignore = "requires empty current schema in local submission_classification_http_test"]
async fn adventure_classification_rejects_before_upload_and_survives_storage_failure() -> Result<()>
{
    let url = std::env::var("ZC_TEST_DATABASE_URL")?;
    let parsed = url::Url::parse(&url)?;
    ensure!(
        parsed.host_str() == Some("127.0.0.1")
            && parsed.path() == "/submission_classification_http_test",
        "Dedicated isolated database required"
    );
    let storage = Arc::new(Storage::default());
    let state = support::state(&url, storage.clone(), false)?;
    state.database.get_or_insert_user(42).await?;
    let token = state
        .config
        .jwt
        .issue(Provider::Gtr, "42", None)?
        .access_token;
    let app = zc_server::app::router(state.clone())?;
    let fixture: Value =
        serde_json::from_str(include_str!("../../../test/fixtures/ghost-v8.json"))?;
    let bytes = hex::decode(fixture["lzmaHex"].as_str().unwrap())?;
    let hash = "A".repeat(32);
    let body = json!({"Level":"classification","Hash":hash,"Time":1.22,"Splits":[],"Speeds":[],"GameVersion":"18.2","ModVersion":"99.0.0","GhostData":base64::engine::general_purpose::STANDARD.encode(bytes)});
    let rejected = request(&app, "POST", "/record/submit", &token, body.clone()).await?;
    assert_eq!(rejected.0, StatusCode::BAD_REQUEST);
    assert_eq!(rejected.1["errorCode"], zc_server::problem::LEVEL_NOT_FOUND);
    let (client, connection) = tokio_postgres::connect(&url, tokio_postgres::NoTls).await?;
    tokio::spawn(async move { connection.await.expect("fixture connection") });
    assert_eq!(
        client
            .query_one(
                include_str!("fixtures/ghost_validation/count_level.sql"),
                &[]
            )
            .await?
            .get::<_, i64>(0),
        0
    );
    let level = state
        .database
        .resolve_submission_level("classification", &hash, false)
        .await?
        .context("workshop level")?;
    assert_eq!(
        request(&app, "POST", "/record/submit", &token, body.clone())
            .await?
            .0,
        StatusCode::BAD_REQUEST
    );
    assert_eq!(storage.uploads.load(Ordering::SeqCst), 0);
    assert!(
        !state
            .database
            .get_level_by_xx_hash(&hash)
            .await?
            .unwrap()
            .adventure
    );
    client.execute(SET_ADVENTURE_LEVEL, &[&level.id]).await?;
    storage.failing.store(true, Ordering::SeqCst);
    assert_eq!(
        request(&app, "POST", "/record/submit", &token, body.clone())
            .await?
            .0,
        StatusCode::SERVICE_UNAVAILABLE
    );
    assert!(
        state
            .database
            .get_level_by_xx_hash(&hash)
            .await?
            .unwrap()
            .adventure
    );
    assert_eq!(
        client
            .query_one(
                include_str!("fixtures/ghost_validation/count_record.sql"),
                &[]
            )
            .await?
            .get::<_, i64>(0),
        0
    );
    storage.failing.store(false, Ordering::SeqCst);
    assert_eq!(
        request(&app, "POST", "/record/submit", &token, body)
            .await?
            .0,
        StatusCode::OK
    );
    assert!(
        state
            .database
            .resolve_submission_level("classification", &hash, false)
            .await?
            .unwrap()
            .adventure
    );
    Ok(())
}
