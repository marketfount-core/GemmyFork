use tauri::Manager;
use url::Url;

#[tauri::command]
pub async fn extract_cookie(app: tauri::AppHandle, target_url: String, cookie_name: String) -> Result<String, String> {
    let auth_window = match app.get_webview_window("auth-login") {
        Some(w) => w,
        None => return Err("Login window not open".to_string()),
    };

    let url_obj = Url::parse(&target_url).map_err(|e| format!("Invalid URL: {}", e))?;
    
    match auth_window.cookies_for_url(url_obj) {
        Ok(cookies) => {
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