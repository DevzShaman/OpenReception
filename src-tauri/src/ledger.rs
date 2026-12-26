use super::*;

pub fn cash(db: &Connection, user: &str, id: i64, d: &mut V) -> Result<()> {
    if id == 0 {
        ensure!(
            !db.prepare(
                "select 1 from records where kind='Cash' and deleted=0 and data->>'Status'='Open'"
            )?
            .exists([])?,
            "Reconcile the existing drawer first"
        );
        let opening = amount(d, "Opening")?;
        *d = json!({"Name":text(d,"Name"),"Opening":text(d,"Opening"),"Opening minor":opening,"Notes":text(d,"Notes"),"Status":"Open"});
        return Ok(());
    }
    let row:String=db.query_row("select data from records where kind='Cash' and id=? and deleted=0 and data->>'Status'='Open'",[id],|r|r.get(0)).map_err(|_|anyhow!("Drawer is already closed"))?;
    let mut prior: V = serde_json::from_str(&row)?;
    let opening = amount(&prior, "Opening")?;
    let counted = amount(d, "Counted")?;
    let net:i64=db.query_row("select coalesce(sum(data->>'Signed minor'),0) from records where kind='Payments' and id>? and data->>'Method'='Cash'",[id],|r|r.get(0))?;
    let expected = opening
        .checked_add(net)
        .ok_or(anyhow!("Drawer total too large"))?;
    let difference = counted
        .checked_sub(expected)
        .ok_or(anyhow!("Drawer variance too large"))?;
    ensure!(
        difference == 0 || !text(d, "Notes").is_empty(),
        "Explain the drawer variance in Notes"
    );
    prior["Status"] = json!("Reconciled");
    prior["Counted"] = json!(text(d, "Counted"));
    prior["Cash movement minor"] = json!(net);
    prior["Expected minor"] = json!(expected);
    prior["Variance minor"] = json!(difference);
    prior["Closed by"] = json!(user);
    prior["Handover"] = json!(text(d, "Assigned"));
    prior["Closing notes"] = json!(text(d, "Notes"));
    *d = prior;
    Ok(())
}
pub fn reverse(db: &Connection, user: &str, id: i64, reason: &str, cfg: &V) -> Result<()> {
    ensure!(!reason.is_empty(), "Reason required");
    let tx = db.unchecked_transaction()?;
    let raw: String = tx.query_row(
        "select data from records where kind='Payments' and id=? and deleted=0",
        [id],
        |r| r.get(0),
    )?;
    let mut d: V = serde_json::from_str(&raw)?;
    ensure!(
        d["Reversal of"].is_null()
            && !tx
                .prepare("select 1 from records where kind='Payments' and data->>'Reversal of'=?")?
                .exists([id])?,
        "Already reversed"
    );
    let was_refund = d["Status"] == "Refund";
    d["Status"] = json!(if was_refund { "Received" } else { "Refund" });
    d["Notes"] = json!(reason);
    let n = save(&tx, user, "Payments", 0, d, true, cfg)?;
    tx.execute(
        "update records set data=json_set(data,'$.Reversal of',?) where id=?",
        (id, n),
    )?;
    log(&tx, user, "Payment reversed", id)?;
    tx.commit()?;
    Ok(())
}
