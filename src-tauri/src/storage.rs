use anyhow::{ensure, Result};
use argon2::{password_hash::SaltString, Argon2, PasswordHash, PasswordHasher, PasswordVerifier};
use rusqlite::{Connection, OpenFlags};
use std::{
    fs,
    path::Path,
    ptr::{null, null_mut},
};
use windows_sys::Win32::{Foundation::LocalFree, Security::Cryptography::*};
pub fn hash(s: &str) -> Result<String> {
    let salt = SaltString::generate(&mut rand::rngs::OsRng);
    Ok(Argon2::default()
        .hash_password(s.as_bytes(), &salt)
        .map_err(|_| anyhow::anyhow!("Credential storage failed"))?
        .to_string())
}
pub fn matches(s: &str, h: &str) -> bool {
    PasswordHash::new(h).is_ok_and(|p| Argon2::default().verify_password(s.as_bytes(), &p).is_ok())
}
fn protect(mut data: Vec<u8>, encrypt: bool) -> Result<Vec<u8>> {
    let input = CRYPT_INTEGER_BLOB {
        cbData: data.len().try_into()?,
        pbData: data.as_mut_ptr(),
    };
    let mut out = CRYPT_INTEGER_BLOB::default();
    // The OS owns the output until LocalFree. Copy only after DPAPI succeeds.
    unsafe {
        let ok = if encrypt {
            CryptProtectData(&input, null(), null(), null(), null(), 1, &mut out)
        } else {
            CryptUnprotectData(&input, null_mut(), null(), null(), null(), 1, &mut out)
        };
        ensure!(
            ok != 0,
            "Windows could not unlock this workspace. Check your Windows account."
        );
        let bytes = std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec();
        LocalFree(out.pbData.cast());
        Ok(bytes)
    }
}
pub fn open(root: &Path) -> Result<(Connection, String)> {
    fs::create_dir_all(root)?;
    let file = root.join("desk.db");
    let key = root.join("desk.key");
    if !key.exists() {
        ensure!(!file.exists(), "Missing workspace key");
        let secret = rand::random::<[u8; 32]>()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>();
        fs::write(&key, protect(secret.into_bytes(), true)?)?;
    }
    let secret = String::from_utf8(protect(fs::read(key)?, false)?)
        .map_err(|_| anyhow::anyhow!("Invalid key"))?;
    let db = Connection::open(file)?;
    db.pragma_update(None, "key", &secret)?;
    let _: String = db.query_row("pragma cipher_version", [], |r| r.get(0))?;
    let version: i64 = db.query_row("pragma user_version", [], |r| r.get(0))?;
    ensure!(version <= 2, "Newer database version");
    db.execute_batch("pragma foreign_keys=on;pragma temp_store=memory;pragma journal_mode=WAL;pragma secure_delete=on;")?;
    if version == 0 {
        db.execute_batch(include_str!("schema.sql"))?
    }
    if version < 2 {
        if version == 1 && db.prepare("select 1 from config")?.exists([])? {
            backup(
                &db,
                &root.join(format!("pre-v2-{}.db", rand::random::<u64>())),
                &secret,
            )?;
        }
        let tx = db.unchecked_transaction()?;
        tx.execute_batch(include_str!("v2.sql"))?;
        tx.commit()?;
    }
    Ok((db, secret))
}
pub fn verify(path: &Path, key: &str) -> Result<String> {
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    db.pragma_update(None, "key", key)?;
    for (sql, expect) in [
        ("pragma user_version", "1"),
        ("pragma integrity_check", "ok"),
    ] {
        let s: String = db.query_row(sql, [], |r| {
            if expect == "1" {
                Ok(r.get::<_, i64>(0)?.to_string())
            } else {
                r.get(0)
            }
        })?;
        ensure!(
            s == expect || (expect == "1" && s == "2"),
            "Backup validation failed"
        )
    }
    ensure!(
        !db.prepare("pragma foreign_key_check")?.exists([])?,
        "Broken references"
    );
    Ok(db.query_row(
        "select json_extract(data,'$.Organization') from config",
        [],
        |r| r.get(0),
    )?)
}
pub fn backup(db: &Connection, path: &Path, key: &str) -> Result<()> {
    ensure!(!path.exists(), "Choose a new backup filename");
    db.execute(
        "attach database ?1 as snapshot key ?2",
        (path.to_string_lossy().as_ref(), key),
    )?;
    let version: i64 = db.query_row("pragma main.user_version", [], |r| r.get(0))?;
    let result = db.execute_batch(&format!(
        "select sqlcipher_export('snapshot');pragma snapshot.user_version={version};"
    ));
    db.execute_batch("detach snapshot")?;
    result?;
    verify(path, key)?;
    Ok(())
}
pub fn restore(db: &Connection, path: &Path, key: &str) -> Result<()> {
    verify(path, key)?;
    db.execute(
        "attach database ?1 as saved key ?2",
        (path.to_string_lossy().as_ref(), key),
    )?;
    let result = (|| -> Result<()> {
        let tx = db.unchecked_transaction()?;
        tx.execute_batch("delete from main.attachments;delete from main.records;")?;
        for table in ["config", "users", "records", "audit", "sqlite_sequence"] {
            tx.execute_batch(&format!(
                "delete from main.{table};insert into main.{table} select * from saved.{table};"
            ))?;
        }
        let version: i64 = tx.query_row("pragma saved.user_version", [], |r| r.get(0))?;
        if version == 2 {
            tx.execute_batch("insert into main.attachments select * from saved.attachments")?
        } else {
            tx.execute_batch(include_str!("v2.sql"))?
        }
        ensure!(
            tx.prepare("select 1 from users where active=1 and admin=1")?
                .exists([])?,
            "No active administrator"
        );
        ensure!(
            !tx.prepare("pragma foreign_key_check")?.exists([])?,
            "Invalid references"
        );
        tx.commit()?;
        Ok(())
    })();
    db.execute_batch("detach saved")?;
    result
}
