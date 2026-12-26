use super::*;
pub fn transition(db: &Connection, user: &str, action: &str, note: &str) -> Result<()> {
    let tx = db.unchecked_transaction()?;
    let (id,raw,elapsed):(i64,String,i64)=tx.query_row("select id,data,max(0,unixepoch('now','localtime')-unixepoch(created)) from records where owner=? and kind='Shifts' and data->>'Status' in ('Active','Break') order by id desc limit 1",[user],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).map_err(|_|anyhow!("No current shift"))?;
    let mut data: V = serde_json::from_str(&raw)?;
    let now = time::OffsetDateTime::now_utc().unix_timestamp();
    let paused = data["Status"] == "Break";
    let mut seconds = data["Break seconds"].as_i64().unwrap_or(0);
    if paused {
        ensure!(action != "pause", "Already on break");
        seconds += (now - data["Paused"].as_i64().unwrap_or(now)).max(0);
        data["Break seconds"] = json!(seconds);
        data.as_object_mut().unwrap().remove("Paused");
    }
    match action {
        "pause" => {
            data["Paused"] = json!(now);
            data["Status"] = json!("Break");
        }
        "resume" => {
            ensure!(paused, "Shift is active");
            data["Status"] = json!("Active");
        }
        "end" => {
            data["Status"] = json!("Ended");
            data["Handover"] = json!(note);
            data["Duration seconds"] = json!(elapsed);
            data["Working seconds"] = json!((elapsed - seconds).max(0));
            let created: i64 = tx.query_row(
                "select count(*) from records where owner=? and id>? and kind<>'Shifts'",
                (user, id),
                |r| r.get(0),
            )?;
            data["Records created"] = json!(created);
        }
        _ => bail!("Unsupported shift operation"),
    }
    tx.execute(
        "update records set data=?,updated=datetime('now','localtime') where id=?",
        (data.to_string(), id),
    )?;
    log(&tx, user, &format!("Shift {action}"), id)?;
    tx.commit()?;
    Ok(())
}
