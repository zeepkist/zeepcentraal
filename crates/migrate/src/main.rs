mod adventure_environment;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    if arguments
        .first()
        .is_some_and(|arg| arg == "generate-adventure-environment")
    {
        anyhow::ensure!(
            arguments.len() == 3,
            "Usage: zc-migrate generate-adventure-environment SOURCE_FOLDER OUTPUT_SQL"
        );
        let (sql, count) = adventure_environment::generate(std::path::Path::new(&arguments[1]))?;
        std::fs::write(&arguments[2], sql)?;
        println!("Wrote {count} adventure environments; no database connection");
        return Ok(());
    }
    zc_core::environment::initialize()?;
    if arguments
        .first()
        .is_some_and(|arg| arg == "optimize-history")
    {
        anyhow::ensure!(
            (2..=3).contains(&arguments.len()),
            "Usage: zeepcentraal-migrate optimize-history backfill|verify|status|cutover|rollback [--writers-paused-and-qualified]"
        );
        let qualified = arguments
            .get(2)
            .is_some_and(|arg| arg == "--writers-paused-and-qualified");
        anyhow::ensure!(arguments.len() == 2 || qualified, "Unknown history option");
        let config = zc_core::DatabaseConfig::from_env(1)?;
        if arguments[1] == "rollback" && qualified {
            zc_database::migrations::restore_history_index(&config.url).await?;
        }
        let database = zc_database::Database::connect(&config.url, 1).await?;
        println!(
            "{}",
            serde_json::to_string_pretty(
                &database
                    .history_optimization(&arguments[1], qualified)
                    .await?
            )?
        );
        return Ok(());
    }
    if arguments
        .first()
        .is_some_and(|arg| arg == "inspect-history")
    {
        anyhow::ensure!(
            arguments.len() == 2,
            "Usage: zc-migrate inspect-history MIGRATION_FOLDER"
        );
        println!(
            "{}",
            serde_json::to_string_pretty(&zc_database::history::inspect(std::path::Path::new(
                &arguments[1]
            ))?)?
        );
        return Ok(());
    }
    if arguments.as_slice() == ["pending"] {
        let database = zc_core::DatabaseConfig::from_env(1)?;
        let report = adoption_report(&database.url, zc_database::adoption::Mode::Verify).await?;
        let pending = zc_database::migrations::has_pending(&report.versions_before_adoption)?;
        println!("{}", if pending { "pending" } else { "current" });
        return Ok(());
    }
    let mode = match arguments.first().map(String::as_str) {
        Some("verify") => zc_database::adoption::Mode::Verify,
        Some("adopt") | None => zc_database::adoption::Mode::Adopt,
        _ => anyhow::bail!(
            "Usage: zeepcentraal-migrate [pending|verify|adopt|inspect-history FOLDER]"
        ),
    };
    anyhow::ensure!(arguments.len() <= 1, "Too many migration arguments");
    let telemetry = zc_telemetry::initialize("migrate")?;
    let operation = if mode == zc_database::adoption::Mode::Verify {
        "migrate.verify"
    } else {
        "migrate.adopt"
    };
    let result = zc_telemetry::observe_operation(operation, migrate(mode)).await;
    let shutdown = telemetry.shutdown().await;
    result?;
    shutdown
}

async fn adoption_report(
    url: &str,
    mode: zc_database::adoption::Mode,
) -> anyhow::Result<zc_database::adoption::AdoptionReport> {
    let migrations = zc_core::environment::var("MIGRATIONS_FOLDER")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|_| std::path::PathBuf::from("packages/database/drizzle"));
    zc_database::adoption::run(url, &migrations, mode).await
}

async fn migrate(mode: zc_database::adoption::Mode) -> anyhow::Result<()> {
    let database = zc_core::DatabaseConfig::from_env(1)?;
    let report = adoption_report(&database.url, mode).await?;
    let applied = if mode == zc_database::adoption::Mode::Adopt {
        zc_database::migrations::run_pending(&database.url).await?
    } else {
        Vec::new()
    };
    println!(
        "verified {} Drizzle migrations; Diesel baseline {}{}",
        report.drizzle_migrations,
        report.baseline_version,
        if report.baseline_created {
            " created"
        } else {
            " present or verify-only"
        },
    );
    if !applied.is_empty() {
        println!("applied Diesel migrations: {}", applied.join(", "));
    }
    Ok(())
}
