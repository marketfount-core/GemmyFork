#![cfg_attr(
  all(not(debug_assertions), target_os = "windows"),
  windows_subsystem = "windows"
)]

mod migrations;
mod browser_auth;

use tauri_plugin_store::Builder as StoreBuilder;
use tauri_plugin_sql::Builder as SqlBuilder;
use keyring::Entry; // Import the Keyring Entry

// --- CUSTOM KEYCHAIN COMMANDS ---

#[tauri::command]
async fn secure_save(key: String, value: String) -> Result<(), String> {
    let entry = Entry::new("marketfount", &key).map_err(|e| e.to_string())?;
    entry.set_password(&value).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn secure_get(key: String) -> Result<String, String> {
    let entry = Entry::new("marketfount", &key).map_err(|e| e.to_string())?;
    match entry.get_password() {
        Ok(pwd) => Ok(pwd),
        Err(keyring::Error::NoEntry) => Ok("".to_string()), // Return empty if not found
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
async fn secure_delete(key: String) -> Result<(), String> {
    let entry = Entry::new("marketfount", &key).map_err(|e| e.to_string())?;
    match entry.delete_password() {
        Ok(_) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()), // Already gone, ignore
        Err(e) => Err(e.to_string()),
    }
}

// --------------------------------

fn main() {
  tauri::Builder::default()
    .plugin(tauri_plugin_log::Builder::default().build())
    .plugin(StoreBuilder::default().build())
    .plugin(
      SqlBuilder::default()
        .add_migrations("sqlite:marketfount.db", migrations::get_migrations())
        .build()
    )
    .plugin(tauri_plugin_fs::init())
    .invoke_handler(tauri::generate_handler![
        browser_auth::extract_cookie,
        secure_save,   // Register New Command
        secure_get,    // Register New Command
        secure_delete  // Register New Command
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}