use anyhow::Result;
use sha2::{Digest, Sha256};
use std::{sync::Arc, time::Duration};
use zc_core::{
    ghosts::{MAX_GHOST_COMPRESSED_BYTES, redact_ghost},
    object_storage::{DownloadConstraints, ObjectStorage},
};
use zc_database::{Database, services::privacy::Redaction};

// Only one object in memory per worker process. The database lease covers restarts.
pub async fn run(
    db: Database,
    storage: Arc<dyn ObjectStorage>,
    mut shutdown: tokio::sync::watch::Receiver<bool>,
) {
    while !*shutdown.borrow() {
        match db.claim_redaction().await {
            Ok(Some(job)) => {
                let ok = redact(&db, storage.as_ref(), &job).await.is_ok();
                if !ok {
                    tracing::warn!(record = job.id_record, "Ghost redaction incomplete");
                }
                if db.finish_redaction(&job, ok).await.is_ok() {
                    continue;
                }
            }
            Ok(None) => {}
            Err(_) => tracing::warn!("Could not claim privacy work"),
        }
        tokio::select! {
            _ = tokio::time::sleep(Duration::from_secs(15)) => {},
            _ = shutdown.changed() => break,
        }
    }
}

async fn redact(db: &Database, storage: &dyn ObjectStorage, job: &Redaction) -> Result<()> {
    let key = &job.original_key;
    let input = storage
        .download(
            key,
            DownloadConstraints {
                max_bytes: MAX_GHOST_COMPRESSED_BYTES,
                ..Default::default()
            },
        )
        .await?;
    let (_, output) = tokio::task::spawn_blocking(move || redact_ghost(&input)).await??;
    let Some(output) = output else { return Ok(()) };
    let digest = hex::encode(Sha256::digest(&output));
    let size = output.len();
    db.check_redaction(job).await?;
    storage
        .upload(key, output, "application/octet-stream")
        .await?;
    storage
        .download(
            key,
            DownloadConstraints {
                max_bytes: MAX_GHOST_COMPRESSED_BYTES,
                expected_bytes: Some(size),
                expected_sha256: Some(&digest),
            },
        )
        .await?;
    Ok(())
}
