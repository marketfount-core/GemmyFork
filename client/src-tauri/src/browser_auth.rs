use tauri::Manager;
use url::Url;

#[tauri::command]
pub async fn extract_cookie(app: tauri::AppHandle, target_url: String, cookie_name: String) -> Result<String, String> {
    // 1. Get the Login Window
    let auth_window = match app.get_webview_window("auth-login") {
        Some(w) => w,
        None => return Err("Login window not open".to_string()),
    };

    // 2. Use the Native Cookie API
    // Parse the dynamic target_url provided by the frontend
    let url_obj = Url::parse(&target_url).map_err(|e| format!("Invalid URL: {}", e))?;
    
    match auth_window.cookies_for_url(url_obj) {
        Ok(cookies) => {
            // 3. Find the specific cookie requested
            for cookie in cookies {
                if cookie.name() == cookie_name {
                    return Ok(cookie.value().to_string());
                }
            }
            Err("Cookie not found yet".to_string())
        },
        Err(e) => Err(format!("Failed to access cookie store: {}", e))
    }
}