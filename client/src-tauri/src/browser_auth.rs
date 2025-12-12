use tauri::Manager;
use url::Url; // Import the Url struct

#[tauri::command]
pub async fn extract_linkedin_cookie(app: tauri::AppHandle) -> Result<String, String> {
    // 1. Get the Login Window
    let auth_window = match app.get_webview_window("auth-login") {
        Some(w) => w,
        None => return Err("Login window not open".to_string()),
    };

    // 2. Use the Native Cookie API
    // FIX 1: Parse the string into a real Url object
    let url_str = "https://www.linkedin.com";
    let url_obj = Url::parse(url_str).map_err(|e| format!("Invalid URL: {}", e))?;
    
    match auth_window.cookies_for_url(url_obj) {
        Ok(cookies) => {
            // 3. Find the 'li_at' cookie
            for cookie in cookies {
                // FIX 2: Use .name() and .value() methods (Getter functions)
                // Note: .name() returns a &str, so we compare directly
                if cookie.name() == "li_at" {
                    return Ok(cookie.value().to_string());
                }
            }
            Err("Cookie not found yet".to_string())
        },
        Err(e) => Err(format!("Failed to access cookie store: {}", e))
    }
}