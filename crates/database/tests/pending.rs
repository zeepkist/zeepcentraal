use diesel::migration::MigrationSource;
use zc_database::migrations::{MIGRATIONS, has_pending};

#[test]
fn pending_checks_every_embedded_version() -> anyhow::Result<()> {
    let mut versions: Vec<_> = MigrationSource::<diesel::pg::Pg>::migrations(&MIGRATIONS)
        .map_err(|error| anyhow::anyhow!(error.to_string()))?
        .iter()
        .map(|migration| migration.name().version().to_string())
        .collect();
    versions.sort();
    assert!(has_pending(&[])?);
    assert!(!has_pending(&versions)?);
    versions.push("99999999999999".into());
    assert!(!has_pending(&versions)?);
    versions.remove(1);
    assert!(has_pending(&versions)?);
    assert!(has_pending(&["99999999999999".into()]).is_err());
    Ok(())
}
