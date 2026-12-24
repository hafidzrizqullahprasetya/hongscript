use crate::Result;
#[cfg(any(desktop, test))]
use std::time::Duration;

#[cfg(desktop)]
const CHECK_TIMEOUT: Duration = Duration::from_secs(12);
#[cfg(desktop)]
const INSTALL_TIMEOUT: Duration = Duration::from_secs(180);

// Resolve the release channel from compile-time overrides or the bundled updater config.
#[cfg(any(desktop, test))]
fn resolve_channel(
    env_url: Option<&str>,
    env_key: Option<&str>,
    config: &tauri::Config,
) -> Option<Result<(String, String)>> {
    let (raw_url, raw_key) = match (env_url, env_key) {
        (Some(url), Some(key)) => (url.trim(), key.trim()),
        _ => {
            let updater = config.plugins.0.get("updater")?;
            let key = updater.get("pubkey").and_then(|v| v.as_str())?.trim();
            let url = updater
                .get("endpoints")
                .and_then(|v| v.as_array())
                .and_then(|items| items.first())
                .and_then(|v| v.as_str())?
                .trim();
            if key.is_empty() || url.is_empty() {
                return None;
            }
            (url, key)
        }
    };
    let parsed = match tauri::Url::parse(raw_url) {
        Ok(url) => url,
        Err(_) => return Some(Err("Alamat pembaruan tidak valid.".into())),
    };
    if parsed.scheme() != "https" || raw_key.is_empty() {
        return Some(Err("Periksa alamat HTTPS dan kunci publik rilis.".into()));
    }
    Some(Ok((parsed.into(), raw_key.into())))
}

#[cfg(desktop)]
pub fn channel(config: &tauri::Config) -> Option<Result<(String, String)>> {
    resolve_channel(
        option_env!("HONGSCRIPT_UPDATE_URL"),
        option_env!("HONGSCRIPT_UPDATE_PUBKEY"),
        config,
    )
}

#[cfg(desktop)]
fn build_updater(
    app: &tauri::AppHandle,
    url: &str,
    key: &str,
    timeout: Duration,
) -> Result<tauri_plugin_updater::Updater> {
    use tauri_plugin_updater::UpdaterExt;
    let endpoint = tauri::Url::parse(url).map_err(|_| "Alamat pembaruan tidak valid.")?;
    app.updater_builder()
        .pubkey(key)
        .endpoints(vec![endpoint])
        .map_err(crate::err)?
        .timeout(timeout)
        .build()
        .map_err(crate::err)
}

// A WebView can only request updates from the endpoint pinned at build time.
#[tauri::command]
pub async fn app_update(app: tauri::AppHandle, install: bool) -> Result<String> {
    #[cfg(desktop)]
    {
        let Some(config) = channel(app.config()) else {
            return Ok("Saluran pembaruan belum dikonfigurasi untuk versi ini.".into());
        };
        let (url, key) = config?;
        let checker = build_updater(&app, &url, &key, CHECK_TIMEOUT)?;
        let Some(update) = checker
            .check()
            .await
            .map_err(|_| "Tidak dapat memeriksa rilis.")?
        else {
            return Ok("HongScript sudah versi terbaru.".into());
        };
        if !install {
            return Ok(format!("Versi {} tersedia.", update.version));
        }
        // Use a longer timeout only when downloading an actual update package.
        let downloader = build_updater(&app, &url, &key, INSTALL_TIMEOUT)?;
        let Some(update) = downloader
            .check()
            .await
            .map_err(|_| "Tidak dapat memeriksa rilis.")?
        else {
            return Ok("HongScript sudah versi terbaru.".into());
        };
        update
            .download_and_install(|_, _| {}, || {})
            .await
            .map_err(|_| "Pembaruan gagal diverifikasi atau dipasang.")?;
        Ok(format!(
            "Versi {} terpasang. Buka ulang aplikasi.",
            update.version
        ))
    }
    #[cfg(mobile)]
    {
        let _ = (app, install);
        Ok("Pembaruan dikelola oleh toko aplikasi perangkat ini.".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config_with(updater: serde_json::Value) -> tauri::Config {
        let mut config: tauri::Config = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        config.plugins.0.insert("updater".into(), updater);
        config
    }

    #[test]
    fn channel_is_none_for_default_dev_config() {
        let config: tauri::Config = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        assert!(resolve_channel(None, None, &config).is_none());
    }

    #[test]
    fn channel_reads_release_config_and_env_override() {
        let release: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.release.conf.json")).unwrap();
        let config = config_with(release["plugins"]["updater"].clone());
        let (url, key) = resolve_channel(None, None, &config).unwrap().unwrap();
        assert_eq!(
            url,
            "https://github.com/hafidzrizqullahprasetya/hongscript/releases/latest/download/latest.json"
        );
        assert!(!key.is_empty());

        let (override_url, override_key) =
            resolve_channel(Some("https://example.com/latest.json"), Some("PUBKEY"), &config)
                .unwrap()
                .unwrap();
        assert_eq!(override_url, "https://example.com/latest.json");
        assert_eq!(override_key, "PUBKEY");
    }

    #[test]
    fn channel_rejects_non_https_or_empty_key() {
        let config = config_with(serde_json::json!({
            "pubkey": "PUBKEY",
            "endpoints": ["http://example.com/latest.json"]
        }));
        assert!(resolve_channel(None, None, &config).unwrap().is_err());
        assert!(resolve_channel(Some("https://example.com/latest.json"), Some(""), &config)
            .unwrap()
            .is_err());
    }
}
