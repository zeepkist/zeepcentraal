use anyhow::Result;
use async_trait::async_trait;

#[derive(Clone, Copy, Debug, Default)]
pub struct DownloadConstraints<'a> {
    pub max_bytes: usize,
    pub expected_bytes: Option<usize>,
    pub expected_sha256: Option<&'a str>,
}

#[async_trait]
pub trait ObjectStorage: Send + Sync {
    async fn upload(&self, key: &str, contents: Vec<u8>, content_type: &str) -> Result<()>;
    async fn download(&self, key: &str, constraints: DownloadConstraints<'_>) -> Result<Vec<u8>>;
    async fn delete(&self, key: &str) -> Result<()>;
}
