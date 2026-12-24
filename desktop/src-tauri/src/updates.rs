use crate::Result;

// A WebView can only request updates from the endpoint pinned at build time.
#[tauri::command]
pub async fn app_update(app: tauri::AppHandle, install: bool) -> Result<String> {
    #[cfg(desktop)]
    {
        use tauri_plugin_updater::UpdaterExt;
        let (Some(url), Some(key)) = (
            option_env!("HONGSCRIPT_UPDATE_URL"),
            option_env!("HONGSCRIPT_UPDATE_PUBKEY"),
        ) else {
            return Ok("Saluran pembaruan belum dikonfigurasi untuk versi ini.".into());
        };
        let endpoint = tauri::Url::parse(url).map_err(|_| "Alamat pembaruan tidak valid.")?;
        if endpoint.scheme() != "https" || key.is_empty() {
            return Err("Periksa alamat HTTPS dan kunci publik rilis.".into());
        }
        let updater = app
            .updater_builder()
            .pubkey(key)
            .endpoints(vec![endpoint])
            .map_err(crate::err)?
            .timeout(std::time::Duration::from_secs(12))
            .build()
            .map_err(crate::err)?;
        let Some(update) = updater
            .check()
            .await
            .map_err(|_| "Tidak dapat memeriksa rilis.")?
        else {
            return Ok("HongScript sudah versi terbaru.".into());
        };
        if !install {
            return Ok(format!("Versi {} tersedia.", update.version));
        }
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
