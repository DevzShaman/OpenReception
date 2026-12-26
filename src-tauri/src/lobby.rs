use super::*;
use tauri::{WebviewUrl, WebviewWindow, WebviewWindowBuilder};
// Lobby windows are never authorized for desk commands. Return only public token numbers.
pub fn tokens(desk: &Desk) -> Result<Vec<i64>> {
    ensure!(
        !desk.user.is_empty() && desk.last.elapsed().as_secs() < 600,
        "Desk locked"
    );
    let db = desk.demo.as_ref().unwrap_or(&desk.db);
    let (raw, admin, rights): (String, bool, String) = db.query_row(
        "select data,admin,rights from config,users where login=? and active=1",
        [&desk.user],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
    )?;
    let cfg: V = serde_json::from_str(&raw)?;
    let ok = allowed(
        &cfg,
        admin,
        &resolve(&cfg, serde_json::from_str(&rights)?),
        "Queue",
        "view",
    );
    ensure!(ok, "Queue unavailable");
    let mut stmt=db.prepare("select id from records where kind='Queue' and deleted=0 and data->>'Status'='Called' order by updated desc limit 12")?;
    let result = stmt
        .query_map([], |r| r.get(0))?
        .collect::<rusqlite::Result<_>>()?;
    Ok(result)
}
#[tauri::command]
pub async fn lobby(
    window: WebviewWindow,
    state: tauri::State<'_, Mutex<Desk>>,
    action: String,
) -> Result<V, String> {
    if window.label() == "lobby" && action == "fullscreen" {
        let current = window.is_fullscreen().map_err(|e| e.to_string())?;
        window.set_fullscreen(!current).map_err(|e| e.to_string())?;
        return Ok(V::Null);
    }
    let list =
        tokens(&*state.lock().map_err(|_| "Restart desk")?).map_err(|_| "Queue unavailable")?;
    if window.label() == "main" && action == "open" {
        if let Some(w) = window.get_webview_window("lobby") {
            w.set_focus().map_err(|e| e.to_string())?;
        } else {
            WebviewWindowBuilder::new(
                window.app_handle(),
                "lobby",
                WebviewUrl::App("index.html#lobby".into()),
            )
            .title("OpenReception · Queue")
            .inner_size(820., 550.)
            .build()
            .map_err(|e| e.to_string())?;
        }
    }
    Ok(json!(list))
}
