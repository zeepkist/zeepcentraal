use anyhow::Result;
use async_trait::async_trait;
use zc_core::object_storage::{DownloadConstraints, ObjectStorage};

pub struct NoStorage;
#[async_trait]
impl ObjectStorage for NoStorage {
    async fn upload(&self, _: &str, _: Vec<u8>, _: &str) -> Result<()> {
        anyhow::bail!("unused")
    }
    async fn download(&self, _: &str, _: DownloadConstraints<'_>) -> Result<Vec<u8>> {
        anyhow::bail!("unused")
    }
    async fn delete(&self, _: &str) -> Result<()> {
        anyhow::bail!("unused")
    }
}
