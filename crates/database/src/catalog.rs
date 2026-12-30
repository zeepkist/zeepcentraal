use anyhow::{Context, Result, ensure};
use diesel::{
    QueryableByName, sql_query,
    sql_types::{Bool, Text},
};
use diesel_async::{AsyncPgConnection, RunQueryDsl};
use serde::Deserialize;
use std::collections::BTreeMap;

#[derive(Deserialize)]
struct Snapshot {
    tables: BTreeMap<String, Object>,
    views: BTreeMap<String, Object>,
}

#[derive(Deserialize)]
struct Object {
    columns: BTreeMap<String, SnapshotColumn>,
}

#[derive(Deserialize)]
struct SnapshotColumn {
    name: String,
    #[serde(rename = "type")]
    data_type: String,
    #[serde(rename = "notNull")]
    not_null: bool,
}

#[derive(Debug, QueryableByName)]
struct CatalogColumn {
    #[diesel(sql_type = Text)]
    table_schema: String,
    #[diesel(sql_type = Text)]
    table_name: String,
    #[diesel(sql_type = Text)]
    column_name: String,
    #[diesel(sql_type = Text)]
    data_type: String,
    #[diesel(sql_type = Bool)]
    not_null: bool,
    #[diesel(sql_type = Text)]
    relation_kind: String,
}

pub async fn verify(connection: &mut AsyncPgConnection) -> Result<()> {
    verified_versions(connection).await.map(|_| ())
}

pub(crate) async fn verified_versions(connection: &mut AsyncPgConnection) -> Result<Vec<String>> {
    let mut snapshot: Snapshot = serde_json::from_str(include_str!(
        "../../../packages/database/drizzle/meta/0086_snapshot.json"
    ))?;
    #[derive(QueryableByName)]
    struct LedgerExists {
        #[diesel(sql_type = Bool)]
        present: bool,
    }
    #[derive(QueryableByName)]
    struct Version {
        #[diesel(sql_type = Text)]
        version: String,
    }
    let mut versions = Vec::new();
    let mut found = false;
    for schema in ["zc_private", "public"] {
        let present = sql_query(
            include_str!("queries/migrations/ledger_exists.sql").replace("{{schema}}", schema),
        )
        .get_result::<LedgerExists>(connection)
        .await?
        .present;
        if present {
            ensure!(!found, "Both public and zc_private Diesel ledgers exist");
            found = true;
            versions.extend(
                sql_query(
                    include_str!("queries/migrations/read_ledger_versions.sql")
                        .replace("{{schema}}", schema),
                )
                .load::<Version>(connection)
                .await?
                .into_iter()
                .map(|row| row.version),
            );
        }
    }
    apply_migration_overlay(&mut snapshot, &versions);
    let rows: Vec<CatalogColumn> =
        sql_query(include_str!("queries/migrations/read_catalog_columns.sql"))
            .load(connection)
            .await
            .context("Failed to inspect PostgreSQL catalog")?;
    let actual: BTreeMap<_, _> = rows
        .into_iter()
        .map(|column| {
            (
                format!(
                    "{}.{}.{}",
                    column.table_schema, column.table_name, column.column_name
                ),
                column,
            )
        })
        .collect();

    for (qualified_name, object) in &snapshot.tables {
        verify_object(qualified_name, object, false, &actual)?;
    }
    for (qualified_name, object) in &snapshot.views {
        verify_object(qualified_name, object, true, &actual)?;
    }
    Ok(versions)
}

fn apply_migration_overlay(snapshot: &mut Snapshot, versions: &[String]) {
    if versions.iter().any(|version| version == "20261112000000") {
        apply_medal_overlay(snapshot, versions);
    }
    if versions.iter().any(|version| version == "20261112010000") {
        snapshot.tables.remove("public.level_medal_threshold");
        snapshot.tables.remove("zc_private.level_medal_revision");
        let columns = &mut snapshot
            .tables
            .get_mut("public.level_item")
            .unwrap()
            .columns;
        for (name, data_type, not_null) in [
            ("validation_time_expert", "double precision", false),
            ("validation_time_apex", "double precision", false),
            ("medal_qualified_at", "timestamp with time zone", false),
            ("medal_due_at", "timestamp with time zone", false),
            ("medal_calculated_at", "timestamp with time zone", false),
            ("medal_calculation_version", "integer", false),
            ("medal_eligible_pb_count", "integer", true),
            ("medal_evaluated_at", "timestamp with time zone", true),
        ] {
            columns.insert(
                name.into(),
                SnapshotColumn {
                    name: name.into(),
                    data_type: data_type.into(),
                    not_null,
                },
            );
        }
    }
    apply_optimization_overlay(snapshot, versions);
    if versions.iter().any(|version| version == "20261019000900") {
        let statistics = snapshot
            .tables
            .remove("zc_private.global_metrics_snapshot")
            .unwrap();
        snapshot
            .tables
            .insert("public.statistics".into(), statistics);
    }
    if versions.iter().any(|version| version == "20261019001000") {
        snapshot
            .tables
            .get_mut("public.statistics")
            .unwrap()
            .columns
            .remove("players_all");
    }
    if versions.iter().any(|version| version == "20261021000000") {
        let columns = &mut snapshot
            .tables
            .get_mut("public.statistics")
            .unwrap()
            .columns;
        for (name, data_type) in [
            ("records_yesterday", "bigint"),
            ("records_last_month", "bigint"),
            ("personal_bests_yesterday", "bigint"),
            ("personal_bests_last_month", "bigint"),
            ("world_records_yesterday", "bigint"),
            ("world_records_last_month", "bigint"),
            ("levels_yesterday", "bigint"),
            ("levels_last_month", "bigint"),
            ("votes_yesterday", "bigint"),
            ("votes_last_month", "bigint"),
            ("active_players_yesterday", "bigint"),
            ("active_players_last_month", "bigint"),
            ("yesterday_start", "timestamp with time zone"),
            ("last_month_start", "timestamp with time zone"),
        ] {
            columns.insert(
                name.into(),
                SnapshotColumn {
                    name: name.into(),
                    data_type: data_type.into(),
                    not_null: true,
                },
            );
        }
    }
    if versions.iter().any(|version| version == "20261019000800") {
        snapshot.tables.remove("zc_private.record_history_index");
        snapshot.tables.remove("zc_private.history_fact_rollout");
        snapshot.tables.remove("zc_private.history_fact_dirty");
    }
    if versions.iter().any(|version| version == "20260928030000") {
        snapshot
            .tables
            .get_mut("public.zsl_round")
            .unwrap()
            .columns
            .insert(
                "steam_announcement_id".into(),
                SnapshotColumn {
                    name: "steam_announcement_id".into(),
                    data_type: "bigint".into(),
                    not_null: false,
                },
            );
    }
    if versions.iter().any(|version| version == "20261008040000") {
        snapshot
            .tables
            .get_mut("public.level")
            .unwrap()
            .columns
            .insert(
                "validation_inputs_updated_at".into(),
                SnapshotColumn {
                    name: "validation_inputs_updated_at".into(),
                    data_type: "timestamp with time zone".into(),
                    not_null: true,
                },
            );
    }
    if versions.iter().any(|version| version == "20261018010000") {
        snapshot
            .tables
            .get_mut("public.level")
            .unwrap()
            .columns
            .insert(
                "validation_metadata_updated_at".into(),
                SnapshotColumn {
                    name: "validation_metadata_updated_at".into(),
                    data_type: "timestamp with time zone".into(),
                    not_null: true,
                },
            );
    }
    apply_donations_overlay(snapshot, versions);
    if versions.iter().any(|version| version == "20260927010000") {
        for (table, columns) in [
            (
                "public.zsl_round",
                vec![
                    ("submission_start", "timestamp with time zone", false),
                    ("submission_end", "timestamp with time zone", false),
                    ("zsl_vote_end", "timestamp with time zone", false),
                    ("cosmetic_vote_end", "timestamp with time zone", false),
                ],
            ),
            (
                "zc_private.level_submissions",
                vec![("level_hash", "text", false), ("authors", "text[]", false)],
            ),
            (
                "zc_private.level_submission_contest",
                vec![
                    ("archive_object_key", "text", false),
                    ("archive_sha256", "text", false),
                    ("archive_size", "bigint", false),
                    ("finalized_at", "timestamp with time zone", false),
                ],
            ),
            (
                "zc_private.level_submission_vote",
                vec![
                    ("id", "bigint", true),
                    ("id_contest", "bigint", true),
                    ("id_user", "integer", true),
                    ("id_level", "integer", true),
                    ("vote_type", "smallint", true),
                    ("date_created", "timestamp with time zone", true),
                ],
            ),
        ] {
            let object = snapshot
                .tables
                .entry(table.into())
                .or_insert_with(|| Object {
                    columns: BTreeMap::new(),
                });
            for (name, data_type, not_null) in columns {
                object.columns.insert(
                    name.into(),
                    SnapshotColumn {
                        name: name.into(),
                        data_type: data_type.into(),
                        not_null,
                    },
                );
            }
        }
    }
    if !versions.iter().any(|version| version == "20260928010000") {
        return;
    }
    for (table, removed) in [
        (
            "zc_private.level_submission_contest",
            &[
                "thread_id",
                "guild_id",
                "forum_id",
                "title",
                "theme",
                "season_number",
                "round_number",
                "mapping_source",
                "publication",
            ][..],
        ),
        (
            "zc_private.level_submissions",
            &[
                "message_id",
                "author_id",
                "message_created_at",
                "message_edited_at",
                "source_error",
                "last_seen",
            ][..],
        ),
    ] {
        let object = snapshot
            .tables
            .get_mut(table)
            .expect("frozen submission table");
        object
            .columns
            .retain(|_, column| !removed.contains(&column.name.as_str()));
    }
    snapshot
        .tables
        .get_mut("zc_private.level_submission_contest")
        .unwrap()
        .columns
        .get_mut("id_zsl_round")
        .unwrap()
        .not_null = true;
    for (table, name, data_type, not_null) in [
        (
            "zc_private.level_submission_contest",
            "next_finalization_at",
            "timestamp with time zone",
            true,
        ),
        (
            "zc_private.level_submission_contest",
            "playlist_revision",
            "bigint",
            true,
        ),
        (
            "zc_private.level_submission_contest",
            "published_revision",
            "bigint",
            true,
        ),
        ("zc_private.level_submissions", "authors", "text[]", true),
        ("zc_private.level_submissions", "revision", "bigint", true),
        (
            "zc_private.level_submissions",
            "next_inspection_at",
            "timestamp with time zone",
            true,
        ),
        (
            "zc_private.level_submissions",
            "inspection_started_at",
            "timestamp with time zone",
            false,
        ),
        (
            "zc_private.level_submission_validation",
            "submission_revision",
            "bigint",
            true,
        ),
    ] {
        snapshot.tables.get_mut(table).unwrap().columns.insert(
            name.into(),
            SnapshotColumn {
                name: name.into(),
                data_type: data_type.into(),
                not_null,
            },
        );
    }
    let columns = [
        ("id_submission", "bigint", true),
        ("desired_revision", "bigint", true),
        ("desired_validation_id", "bigint", false),
        ("delivered_revision", "bigint", false),
        ("delivered_validation_id", "bigint", false),
        ("message_id", "text", false),
        ("payload_digest", "text", false),
        ("attempt_started_at", "timestamp with time zone", false),
        ("next_attempt_at", "timestamp with time zone", true),
        ("last_error", "text", false),
        ("date_updated", "timestamp with time zone", true),
    ]
    .into_iter()
    .map(|(name, data_type, not_null)| {
        (
            name.into(),
            SnapshotColumn {
                name: name.into(),
                data_type: data_type.into(),
                not_null,
            },
        )
    })
    .collect();
    snapshot.tables.insert(
        "zc_private.level_submission_notification".into(),
        Object { columns },
    );
}

fn apply_optimization_overlay(snapshot: &mut Snapshot, versions: &[String]) {
    if versions.iter().any(|version| version == "20261019000000") {
        let columns = [
            ("singleton", "boolean", true),
            ("semantics_version", "integer", true),
            ("records", "bigint", true),
            ("records_today", "bigint", true),
            ("records_month", "bigint", true),
            ("personal_bests", "bigint", true),
            ("personal_bests_today", "bigint", true),
            ("personal_bests_month", "bigint", true),
            ("world_records", "bigint", true),
            ("world_records_today", "bigint", true),
            ("world_records_month", "bigint", true),
            ("levels", "bigint", true),
            ("levels_today", "bigint", true),
            ("levels_month", "bigint", true),
            ("votes", "bigint", true),
            ("votes_today", "bigint", true),
            ("votes_month", "bigint", true),
            ("players", "bigint", true),
            ("players_all", "bigint", true),
            ("ranked_players", "bigint", true),
            ("active_players_today", "bigint", true),
            ("active_players_month", "bigint", true),
            ("as_of", "timestamp with time zone", true),
            ("day_start", "timestamp with time zone", true),
            ("month_start", "timestamp with time zone", true),
            ("time_zone", "text", true),
        ];
        snapshot.tables.insert(
            "zc_private.global_metrics_snapshot".into(),
            Object {
                columns: columns
                    .into_iter()
                    .map(|(name, data_type, not_null)| {
                        (
                            name.into(),
                            SnapshotColumn {
                                name: name.into(),
                                data_type: data_type.into(),
                                not_null,
                            },
                        )
                    })
                    .collect(),
            },
        );
    }
    if versions.iter().any(|version| version == "20261019000600") {
        let columns = [
            ("id", "integer", true),
            ("time", "real", true),
            ("date_created", "timestamp with time zone", true),
            ("level_id", "integer", true),
            ("user_id", "integer", true),
            ("level_position", "integer", false),
            ("contribution_rank", "integer", false),
            ("level_points", "integer", false),
            ("level_decayed_points", "real", false),
            ("player_decayed_points", "real", false),
            ("is_personal_best", "boolean", true),
            ("is_world_record", "boolean", true),
            ("has_contribution", "boolean", true),
            ("record_eligible", "boolean", true),
        ];
        snapshot.tables.insert(
            "zc_private.record_history_fact".into(),
            Object {
                columns: columns
                    .into_iter()
                    .map(|(name, data_type, not_null)| {
                        (
                            name.into(),
                            SnapshotColumn {
                                name: name.into(),
                                data_type: data_type.into(),
                                not_null,
                            },
                        )
                    })
                    .collect(),
            },
        );
    }
    if versions.iter().any(|version| version == "20261019000600") {
        let columns = [("id", "integer", true)];
        snapshot.tables.insert(
            "zc_private.history_fact_dirty".into(),
            Object {
                columns: columns
                    .into_iter()
                    .map(|(name, data_type, not_null)| {
                        (
                            name.into(),
                            SnapshotColumn {
                                name: name.into(),
                                data_type: data_type.into(),
                                not_null,
                            },
                        )
                    })
                    .collect(),
            },
        );
    }
    if versions.iter().any(|version| version == "20261019000600") {
        let columns = [
            ("singleton", "boolean", true),
            ("backfill_after", "integer", true),
            ("backfill_done", "boolean", true),
            ("verify_after", "integer", true),
            ("verified", "boolean", true),
            ("original_view", "text", true),
            ("switched_at", "timestamp with time zone", false),
        ];
        snapshot.tables.insert(
            "zc_private.history_fact_rollout".into(),
            Object {
                columns: columns
                    .into_iter()
                    .map(|(name, data_type, not_null)| {
                        (
                            name.into(),
                            SnapshotColumn {
                                name: name.into(),
                                data_type: data_type.into(),
                                not_null,
                            },
                        )
                    })
                    .collect(),
            },
        );
    }
}

fn apply_donations_overlay(snapshot: &mut Snapshot, versions: &[String]) {
    if !versions.iter().any(|version| version == "20260928020000") {
        return;
    }
    let columns = [
        ("message_id", "uuid", true),
        ("timestamp", "timestamp with time zone", true),
        ("type", "text", true),
        ("is_public", "boolean", true),
        ("url", "text", true),
        ("is_subscription_payment", "boolean", true),
        ("is_first_subscription_payment", "boolean", true),
        ("kofi_transaction_id", "uuid", true),
        ("tier_name", "text", false),
        ("discord_userid", "bigint", false),
    ];
    let object = |columns: &[(&str, &str, bool)]| Object {
        columns: columns
            .iter()
            .map(|&(name, data_type, not_null)| {
                (
                    name.to_owned(),
                    SnapshotColumn {
                        name: name.to_owned(),
                        data_type: data_type.to_owned(),
                        not_null,
                    },
                )
            })
            .collect(),
    };
    snapshot
        .tables
        .insert("zc_private.donations".into(), object(&columns));
    snapshot.views.insert(
        "public.donations".into(),
        object(&[
            ("is_subscription_payment", "boolean", false),
            ("tier_name", "text", false),
            ("discord_userid", "bigint", false),
        ]),
    );
}

fn apply_medal_overlay(snapshot: &mut Snapshot, versions: &[String]) {
    let object = |columns: &[(&str, &str, bool)]| Object {
        columns: columns
            .iter()
            .map(|&(name, data_type, not_null)| {
                (
                    name.to_owned(),
                    SnapshotColumn {
                        name: name.to_owned(),
                        data_type: data_type.to_owned(),
                        not_null,
                    },
                )
            })
            .collect(),
    };
    if versions.iter().any(|version| version == "20261230010000") {
        snapshot
            .tables
            .get_mut("public.level_item")
            .unwrap()
            .columns
            .extend(
                object(&[
                    ("validation_time_phantom", "double precision", false),
                    ("medal_phantom_qualified_at", "timestamp with time zone", false),
                    ("medal_phantom_due_at", "timestamp with time zone", false),
                    ("medal_phantom_calculated_at", "timestamp with time zone", false),
                ])
                .columns,
            );
        snapshot
            .tables
            .get_mut("public.user_points")
            .unwrap()
            .columns
            .extend(object(&[("medal_phantom", "integer", true)]).columns);
    }
    snapshot
        .tables
        .get_mut("public.personal_best_global")
        .unwrap()
        .columns
        .extend(object(&[("medal", "smallint", false)]).columns);
    for name in [
        "medal_apex",
        "medal_expert",
        "medal_author",
        "medal_gold",
        "medal_silver",
        "medal_bronze",
        "medal_none",
    ] {
        snapshot
            .tables
            .get_mut("public.user_points")
            .unwrap()
            .columns
            .extend(object(&[(name, "integer", true)]).columns);
    }
    snapshot.tables.insert(
        "public.level_medal_threshold".into(),
        object(&[
            ("id_level", "integer", true),
            ("source_item_id", "integer", false),
            ("author_ms", "bigint", false),
            ("gold_ms", "bigint", false),
            ("silver_ms", "bigint", false),
            ("bronze_ms", "bigint", false),
            ("qualified_at", "timestamp with time zone", false),
            ("due_at", "timestamp with time zone", false),
            ("expert_ms", "bigint", false),
            ("apex_ms", "bigint", false),
            ("revision", "integer", true),
            ("calculation_version", "integer", true),
            ("eligible_pb_count", "integer", true),
            ("calculated_at", "timestamp with time zone", false),
            ("evaluated_at", "timestamp with time zone", true),
        ]),
    );
    snapshot.tables.insert(
        "zc_private.level_medal_revision".into(),
        object(&[
            ("id_level", "integer", true),
            ("revision", "integer", true),
            ("content_hash", "text", true),
            ("source_item_id", "integer", false),
            ("author_ms", "bigint", false),
            ("expert_ms", "bigint", false),
            ("apex_ms", "bigint", false),
            ("eligible_pb_count", "integer", true),
            ("calculation_version", "integer", true),
            ("calculated_at", "timestamp with time zone", true),
            ("reason", "text", true),
            ("reference_records", "jsonb", true),
        ]),
    );
}

fn verify_object(
    qualified_name: &str,
    object: &Object,
    view: bool,
    actual: &BTreeMap<String, CatalogColumn>,
) -> Result<()> {
    let (schema, table) = qualified_name
        .split_once('.')
        .context("Drizzle snapshot object lacks schema")?;
    for expected in object.columns.values() {
        let key = format!("{schema}.{table}.{}", expected.name);
        let column = actual
            .get(&key)
            .with_context(|| format!("PostgreSQL catalog is missing {key}"))?;
        ensure!(
            column.data_type == normalize_type(&expected.data_type),
            "PostgreSQL type differs for {key}: expected {}, found {}",
            normalize_type(&expected.data_type),
            column.data_type
        );
        if !view {
            ensure!(
                column.not_null == expected.not_null,
                "PostgreSQL nullability differs for {key}"
            );
            ensure!(
                matches!(column.relation_kind.as_str(), "r" | "p"),
                "PostgreSQL object {schema}.{table} is not a table"
            );
        } else {
            ensure!(
                matches!(column.relation_kind.as_str(), "v" | "m"),
                "PostgreSQL object {schema}.{table} is not a view"
            );
        }
    }
    Ok(())
}

fn normalize_type(value: &str) -> String {
    match value {
        "varchar" => "character varying".to_owned(),
        value if value.starts_with("varchar(") => value.replacen("varchar", "character varying", 1),
        _ => value.to_owned(),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn drizzle_varchar_names_match_pg_catalog() {
        assert_eq!(super::normalize_type("varchar"), "character varying");
        assert_eq!(
            super::normalize_type("varchar(255)"),
            "character varying(255)"
        );
        assert_eq!(super::normalize_type("integer[]"), "integer[]");
    }
}
