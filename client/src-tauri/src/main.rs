// client/src-tauri/src/main.rs
#![cfg_attr(
  all(not(debug_assertions), target_os = "windows"),
  windows_subsystem = "windows"
)]

mod migrations;

// Add the 'use' statements for the plugins
use tauri_plugin_store::Builder as StoreBuilder;
use tauri_plugin_sql::Builder as SqlBuilder;
use tauri_plugin_keyring; 

fn main() {
  tauri::Builder::default()
    .plugin(StoreBuilder::default().build()) // Use the imported builder
    .plugin(
      SqlBuilder::default()
        // Call our migrations function
        .add_migrations("sqlite:marketfount.db", migrations::get_migrations())
        .build()
    )
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_keyring::init())
    
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}