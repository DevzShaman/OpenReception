use super::*;
pub fn perform(
    db: &Connection,
    root: &std::path::Path,
    key: &str,
    user: &str,
    p: &V,
) -> Result<()> {
    let op = text(p, "op");
    let reason = text(p, "reason");
    let id = p["id"].as_i64().unwrap_or(0);
    log(db, user, &format!("Requested {op}"), id)?;
    let h: String = db.query_row("select hash from users where login=?", [user], |r| r.get(0))?;
    ensure!(matches(text(p, "password"), &h), "Incorrect password");
    ensure!(
        (3..=200).contains(&reason.len()),
        "Enter a reason of 3 to 200 characters"
    );
    if op == "reset" {
        ensure!(
            text(p, "confirmation") == "RESET WORKSPACE",
            "Type RESET WORKSPACE"
        );
        backup(
            db,
            &root.join(format!("before-reset-{}.db", rand::random::<u64>())),
            key,
        )?;
    }
    let tx = db.unchecked_transaction()?;
    match op{
"reset"=>tx.execute_batch("delete from attachments;delete from records;delete from users;delete from config;delete from audit;")?,
"purge"|"anonymize"=>{
let k:String=tx.query_row("select kind from records where id=?",[id],|r|r.get(0))?;
ensure!(!matches!(k.as_str(),"Bills"|"Payments"|"Cash"|"Shifts"|"Restrictions"),"Protected register");
ensure!(!tx.prepare("select 1 from records where data->>'Source ID'=?")?.exists([id])?,"Dependent records exist");
if op=="purge"{
ensure!(tx.execute("delete from records where id=? and deleted=1",[id])?==1,"Only recycled records can be removed");
}else{
ensure!(matches!(k.as_str(),"Contacts"|"Visits"|"Enquiries"|"Calls"),"Anonymization unavailable");
tx.execute("delete from attachments where record_id=?",[id])?;
tx.execute("update records set data=json_object('Name','Anonymous','Status',data->>'Status'),updated=datetime('now','localtime') where id=?",[id])?;
}
}
"correctShift"=>{
let note=text(p,"note");ensure!(!note.is_empty(),"Enter the correction");
ensure!(tx.execute("update records set data=json_set(data,'$.Correction',?),updated=datetime('now','localtime') where id=? and kind='Shifts' and data->>'Status'='Ended'",(note,id))?==1,"Choose an ended shift");
}
_=>bail!("Unsupported operation")
}
    log(&tx, user, &format!("{op} / {reason}"), id)?;
    tx.commit()?;
    Ok(())
}
