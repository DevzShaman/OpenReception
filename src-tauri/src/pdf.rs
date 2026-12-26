use super::*;
use webview2_com::{Microsoft::Web::WebView2::Win32::ICoreWebView2_7, PrintToPdfCompletedHandler};
use windows_core::{Interface, HSTRING};

#[tauri::command]
pub async fn render_pdf(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, Mutex<Desk>>,
    kind: String,
    ids: Vec<i64>,
) -> Result<String, String> {
    if window.label() != "main" {
        return Err("Desk access denied".into());
    }
    let folder = {
        let mut desk = state.lock().map_err(|_| "Restart the desk")?;
        let auth = desk
            .run(json!({"op":"pdf","kind":kind,"ids":ids}))
            .map_err(|e| e.to_string())?;
        if auth["ok"] != true {
            return Err("Session expired".into());
        }
        desk.root.join("Reports")
    };
    std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    let path = folder.join(format!(
        "Report-{}-{}.pdf",
        time::OffsetDateTime::now_utc().unix_timestamp(),
        rand::random::<u32>()
    ));
    let filename = HSTRING::from(path.as_os_str());
    let (tx, rx) = std::sync::mpsc::channel();
    window
        .with_webview(move |view| {
            let done = tx.clone();
            let handler = PrintToPdfCompletedHandler::create(Box::new(move |status, ok| {
                let _ = done.send(status.is_ok() && ok);
                Ok(())
            }));
            // WebView2 must be accessed on its owning thread. Wait for completion off-thread.
            let result = unsafe {
                view.controller()
                    .CoreWebView2()
                    .and_then(|v| v.cast::<ICoreWebView2_7>())
                    .and_then(|v| v.PrintToPdf(&filename, None, &handler))
            };
            if result.is_err() {
                let _ = tx.send(false);
            }
        })
        .map_err(|e| e.to_string())?;
    if rx.recv_timeout(std::time::Duration::from_secs(60)) != Ok(true) {
        return Err("PDF failed. Check WebView2 and storage.".into());
    }
    Ok(path.display().to_string())
}
