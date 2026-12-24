// Keep device secrets and bearer tokens out of the WebView. Only bundled macOS
// builds register these commands, never a WebView serving a localhost dev build.
use crate::{Result, Value, json};
use reqwest::{Client, redirect::Policy};
use security_framework::passwords::{
    delete_generic_password, get_generic_password, set_generic_password,
};
use std::{sync::Mutex, time::Duration};

const ORIGIN: &str = "https://script.hongfilms.com";
const CLIENT: &str = "hongscript-macos";
const SERVICE: &str = "com.hongfilms.hongscript";
const KEY: &str = "script.hongfilms.com";
const NETWORK: &str = "Tidak dapat terhubung ke HongScript.";
const KEYCHAIN: &str = "Tidak dapat mengakses Keychain macOS.";
const INVALID: &str = "Sesi masuk tidak valid. Coba lagi.";
static PENDING: Mutex<Option<(String, String)>> = Mutex::new(None);

fn token() -> Result<Option<String>> {
    match get_generic_password(SERVICE, KEY) {
        Ok(bytes) => Ok(Some(String::from_utf8(bytes).map_err(|_| KEYCHAIN)?)),
        Err(e) if e.code() == -25300 => Ok(None), // errSecItemNotFound
        Err(_) => Err(KEYCHAIN.into()),
    }
}

fn api_client(path: &str) -> Result<Client> {
    // Bundles without an updater must also be able to open the first HTTPS connection.
    if rustls::crypto::CryptoProvider::get_default().is_none() {
        // Another request may have initialized the process-wide provider concurrently.
        let _ = rustls::crypto::ring::default_provider().install_default();
    }
    Client::builder()
        .redirect(Policy::none())
        .timeout(Duration::from_secs(match path {
            "account" => 10,
            "hongfilms-ai" | "messages" => 95,
            _ => 30,
        }))
        .build()
        .map_err(|_| NETWORK.to_string())
}

async fn request(path: &str, body: Option<Value>, session: Option<&str>) -> Result<(u16, Value)> {
    let client = api_client(path)?;
    let url = format!("{ORIGIN}/api/{path}");
    let mut req = match body {
        Some(data) => client.post(url).header("Origin", ORIGIN).json(&data),
        None => client.get(url),
    };
    if let Some(value) = session {
        req = req.bearer_auth(value);
    }
    let response = req.send().await.map_err(|_| NETWORK)?;
    let status = response.status().as_u16();
    Ok((status, response.json().await.map_err(|_| NETWORK)?))
}

fn allowed(path: &str, post: bool) -> bool {
    matches!(
        (path, post),
        ("account", false)
            | (
                "project" | "team" | "messages" | "chat" | "hongfilms-ai" | "auth/sign-out",
                true
            )
    )
}

#[tauri::command]
pub async fn mac_api(path: String, body: Option<Value>) -> Result<(u16, Value)> {
    if !allowed(&path, body.is_some()) {
        return Err(INVALID.into());
    }
    let session = token()?;
    let result = request(&path, body, session.as_deref()).await?;
    if path == "auth/sign-out" && result.0 == 200 && session.is_some() {
        delete_generic_password(SERVICE, KEY).map_err(|_| KEYCHAIN)?;
    }
    Ok(result)
}

#[tauri::command]
pub async fn mac_login_start() -> Result<String> {
    let (status, data) =
        request("auth/device/code", Some(json!({"client_id": CLIENT})), None).await?;
    if status != 200 {
        return Err("Layanan masuk untuk Mac belum tersedia di server HongScript.".into());
    }
    let code = data["user_code"].as_str().ok_or(INVALID)?;
    let secret = data["device_code"].as_str().ok_or(INVALID)?;
    if code.len() != 8 || !code.bytes().all(|b| b.is_ascii_alphanumeric()) || secret.is_empty() {
        return Err(INVALID.into());
    }
    if !std::process::Command::new("/usr/bin/open")
        .arg(format!("{ORIGIN}/device"))
        .status()
        .is_ok_and(|s| s.success())
    {
        return Err("Browser tidak dapat dibuka.".into());
    }
    *PENDING.lock().map_err(|_| INVALID)? = Some((code.into(), secret.into()));
    Ok(code.into())
}

#[tauri::command]
pub async fn mac_login_poll(code: String, cancel: bool) -> Result<bool> {
    let secret = {
        let mut pending = PENDING.lock().map_err(|_| INVALID)?;
        let (current, secret) = pending.as_ref().ok_or(INVALID)?;
        if current != &code {
            return Err(INVALID.into());
        }
        if cancel {
            *pending = None;
            return Ok(false);
        }
        secret.clone()
    };
    let (status, data) = request(
        "auth/device/token",
        Some(json!({
            "client_id": CLIENT, "device_code": secret,
            "grant_type": "urn:ietf:params:oauth:grant-type:device_code"
        })),
        None,
    )
    .await?;
    let mut pending = PENDING.lock().map_err(|_| INVALID)?;
    if !pending.as_ref().is_some_and(|(_, value)| value == &secret) {
        return Err(INVALID.into());
    }
    if status == 400
        && matches!(
            data["error"].as_str(),
            Some("authorization_pending" | "slow_down")
        )
    {
        return Ok(false);
    }
    *pending = None;
    if status != 200 {
        return Err("Permintaan ditolak atau kode sudah kedaluwarsa. Coba masuk lagi.".into());
    }
    let value = data["access_token"]
        .as_str()
        .filter(|s| !s.is_empty())
        .ok_or(INVALID)?;
    set_generic_password(SERVICE, KEY, value.as_bytes()).map_err(|_| KEYCHAIN)?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn account_client_works_without_updater() {
        assert!(api_client("account").is_ok());
        assert!(api_client("project").is_ok());
    }

    #[test]
    fn restrict_mac_api() {
        assert!(allowed("account", false));
        assert!(allowed("project", true));
        for path in [
            "auth/device/token",
            "https://example.org",
            "../account",
            "account?x",
            "auth/get-session",
        ] {
            assert!(!allowed(path, true) && !allowed(path, false));
        }
        assert!(!allowed("account", true));
        assert!(!allowed("project", false));
    }
}
