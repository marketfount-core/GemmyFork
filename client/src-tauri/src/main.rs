#![cfg_attr(
  all(not(debug_assertions), target_os = "windows"),
  windows_subsystem = "windows"
)]

mod migrations;
mod browser_auth;

// Add the 'use' statements for the plugins
use tauri_plugin_store::Builder as StoreBuilder;
use tauri_plugin_sql::Builder as SqlBuilder;
use tauri_plugin_keychain; 

fn main() {
  tauri::Builder::default()
    .plugin(StoreBuilder::default().build())
    .plugin(
      SqlBuilder::default()
        .add_migrations("sqlite:marketfount.db", migrations::get_migrations())
        .build()
    )
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_keychain::init())
    // --- REGISTER COMMAND ---
    .invoke_handler(tauri::generate_handler![
        browser_auth::extract_linkedin_cookie
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}