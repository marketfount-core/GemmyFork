use tauri_plugin_sql::{Migration, MigrationKind};

// We change this from a const slice to a function that returns a Vec
pub fn get_migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "create_initial_tables",
            sql: include_str!("../migrations/v1_initial.sql"),
            kind: MigrationKind::Up,
        },
    ]
}