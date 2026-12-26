use super::*;
// Links are assigned once, and the appointment change shares the record transaction.
pub fn synchronize(
    db: &Connection,
    user: &str,
    kind: &str,
    record: i64,
    cfg: &V,
    admin: bool,
    rights: &V,
) -> Result<()> {
    let raw: String = db.query_row("select data from records where id=?", [record], |r| {
        r.get(0)
    })?;
    let data: V = serde_json::from_str(&raw)?;
    let Some(source) = data["Source ID"].as_i64() else {
        return Ok(());
    };
    let (parent, status): (String, String) = db
        .query_row(
            "select kind,coalesce(data->>'Status','') from records where id=? and deleted=0",
            [source],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(|_| anyhow!("Missing linked record"))?;
    ensure!(
        allowed(cfg, admin, rights, &parent, "view")
            && matches!(
                parent.as_str(),
                "Visits" | "Appointments" | "Contacts" | "Enquiries"
            )
            && parent != kind
            && matches!(kind, "Queue" | "Appointments" | "Visits"),
        "Invalid link or permission denied"
    );
    if kind == "Queue" && !matches!(text(&data, "Status"), "Completed" | "Cancelled" | "Skipped") {
        ensure!(!db.prepare("select 1 from records where kind='Queue' and deleted=0 and data->>'Source ID'=? and id<>? and data->>'Status' not in ('Completed','Cancelled','Skipped')")?.exists((source,record))?,"Already in the queue");
    }
    if parent == "Appointments" {
        ensure!(
            allowed(cfg, admin, rights, &parent, "edit"),
            "Appointment edit permission required"
        );
        ensure!(
            status != "Cancelled" && status != "No-show",
            "Appointment is not active"
        );
        let next = match (kind, text(&data, "Status")) {
            ("Visits", "Checked in")
                if !matches!(status.as_str(), "Waiting" | "In progress" | "Completed") =>
            {
                "Arrived"
            }
            ("Queue", "Waiting" | "Held") => "Waiting",
            ("Queue", "Called") => "In progress",
            ("Queue", "Completed") => "Completed",
            ("Queue", "Skipped" | "Cancelled") => "Arrived",
            _ => return Ok(()),
        };
        ensure!(
            status != "Completed" || next == "Completed",
            "Appointment is complete"
        );
        db.execute("update records set data=json_set(data,'$.Status',?),updated=datetime('now','localtime') where id=?",(next,source))?;
        log(db, user, &format!("Appointment {next}"), source)?;
    }
    Ok(())
}
