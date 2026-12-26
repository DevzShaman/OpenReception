use super::*;
use std::path::Path;

// Transfer archives have their own random secret. No DPAPI material leaves the workstation.
pub fn create(db: &Connection, path: &Path) -> Result<String> {
    let key = rand::random::<[u8; 32]>()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();
    backup(db, path, &key)?;
    Ok(key)
}
pub fn inspect(path: &Path, key: &str) -> Result<String> {
    ensure!(
        key.len() == 64 && key.bytes().all(|c| c.is_ascii_hexdigit()),
        "Enter the complete 64-character transfer key"
    );
    verify(path, key).map_err(|_| anyhow!("The transfer key or backup is invalid"))
}
pub fn import(db: &Connection, path: &Path, key: &str, password: &str) -> Result<()> {
    ensure!(
        !db.prepare("select 1 from config")?.exists([])?,
        "Only a new workspace can import a transfer backup"
    );
    inspect(path, key)?;
    let saved = Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    saved.pragma_update(None, "key", key)?;
    let (admin, hash): (String, String) = saved.query_row(
        "select login,hash from users where active=1 and admin=1",
        [],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    ensure!(matches(password, &hash), "Incorrect administrator password");
    drop(saved);
    restore(db, path, key)?;
    db.execute_batch(
        "drop table if exists wizard;update config set data=json_remove(data,'$.backupLocation');",
    )?;
    log(db, &admin, "Workspace imported", 0)
}
