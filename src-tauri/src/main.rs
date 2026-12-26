#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod domain;
mod ledger;
mod links;
mod lobby;
mod maintenance;
mod pdf;
mod reports;
mod shifts;
mod storage;
mod transfer;
use anyhow::{anyhow, bail, ensure, Result};
use domain::*;
use rusqlite::{Connection, OptionalExtension};
use serde_json::{json, Value as V};
use std::{path::PathBuf, sync::Mutex, time::Instant};
use storage::*;
use tauri::Manager;

struct Desk {
    db: Connection,
    key: String,
    root: PathBuf,
    user: String,
    last: Instant,
    demo: Option<Connection>,
    preview: Option<PathBuf>,
}
fn rows(db: &Connection, sql: &str) -> Result<Vec<V>> {
    let mut stmt = db.prepare(sql)?;
    let list = stmt.query_map([], |r| r.get::<_, String>(0))?;
    list.map(|s| Ok(serde_json::from_str(&s?)?)).collect()
}
fn setup(db: &Connection, p: &V) -> Result<()> {
    let c = &p["cfg"];
    ensure!(
        c["backupLocation"].is_null(),
        "Choose a backup drive after setup"
    );
    let a = text(p, "Username");
    let u = text(p, "Employee ID");
    ensure!(
        [
            a,
            u,
            text(c, "Organization"),
            text(p, "Receptionist"),
            text(p, "Administrator")
        ]
        .iter()
        .all(|v| !v.is_empty())
            && !a.eq_ignore_ascii_case(u),
        "Check organization and distinct account IDs"
    );
    password(text(p, "Password"))?;
    pin(text(p, "PIN"))?;
    ensure!(text(p, "Recovery").len() >= 32, "Save your recovery key");
    let tx = db.unchecked_transaction()?;
    tx.execute(
        "insert into config values(1,?,?)",
        (c.to_string(), hash(text(p, "Recovery"))?),
    )?;
    tx.execute(
        "insert into users(login,name,hash,admin) values(?,?,?,1)",
        (a, text(p, "Administrator"), hash(text(p, "Password"))?),
    )?;
    tx.execute(
        "insert into users(login,name,hash,rights,shift) values(?,?,?,?,?)",
        (
            u,
            text(p, "Receptionist"),
            hash(text(p, "PIN"))?,
            p["rights"].to_string(),
            text(p, "Shift"),
        ),
    )?;
    if let Some(team) = p["team"].as_array() {
        for person in team {
            let id = text(person, "Employee ID");
            let name = text(person, "Receptionist");
            ensure!(
                !id.is_empty()
                    && !name.is_empty()
                    && !tx
                        .prepare("select 1 from users where login=?")?
                        .exists([id])?,
                "Check additional receptionist names and unique IDs"
            );
            pin(text(person, "PIN"))?;
            tx.execute(
                "insert into users(login,name,hash,rights,shift) values(?,?,?,?,?)",
                (
                    id,
                    name,
                    hash(text(person, "PIN"))?,
                    person["rights"].to_string(),
                    text(person, "Shift"),
                ),
            )?;
        }
    }
    tx.execute_batch("drop table if exists wizard")?;
    log(&tx, a, "Setup", 0)?;
    tx.commit()?;
    Ok(())
}
impl Desk {
    fn scheduled(&self, exit: bool) -> Result<()> {
        let raw: Option<String> = self
            .db
            .query_row("select data from config", [], |r| r.get(0))
            .optional()?;
        let Some(raw) = raw else { return Ok(()) };
        let cfg: V = serde_json::from_str(&raw)?;
        let hours = cfg["backupHours"].as_i64().unwrap_or(0);
        if exit && cfg["backupExit"] != true || !exit && !(1..=8760).contains(&hours) {
            return Ok(());
        }
        let location = text(&cfg, "backupLocation");
        let folder = if location.is_empty() {
            self.root.join("Snapshots")
        } else {
            let dir = PathBuf::from(location);
            ensure!(
                dir.parent().is_some_and(|p| p.is_dir()),
                "Backup drive unavailable"
            );
            dir
        };
        std::fs::create_dir_all(&folder)?;
        let mut files = std::fs::read_dir(&folder)?
            .flatten()
            .filter_map(|f| {
                let name = f.file_name().into_string().ok()?;
                let n = name
                    .strip_prefix("auto-")?
                    .strip_suffix(".db")?
                    .parse::<i64>()
                    .ok()?;
                Some((n, f.path()))
            })
            .collect::<Vec<_>>();
        files.sort();
        let now = time::OffsetDateTime::now_utc().unix_timestamp();
        if files
            .last()
            .is_some_and(|(stamp, _)| now - *stamp < if exit { 1 } else { hours * 3600 })
        {
            return Ok(());
        }
        let temp = folder.join(format!("writing-{now}.tmp"));
        backup(&self.db, &temp, &self.key)?;
        std::fs::rename(temp, folder.join(format!("auto-{now}.db")))?;
        log(&self.db, "system", "Automatic backup verified", 0)?;
        let keep = cfg["backupKeep"].as_u64().unwrap_or(10).clamp(1, 365) as usize;
        for (_, path) in files.iter().rev().skip(keep - 1) {
            std::fs::remove_file(path)?
        }
        Ok(())
    }

    fn run(&mut self, p: V) -> Result<V> {
        let op = text(&p, "op");
        if op == "demo" {
            self.preview = None;
            let db = Connection::open_in_memory()?;
            db.execute_batch(include_str!("schema.sql"))?;
            db.execute_batch(include_str!("v2.sql"))?;
            db.execute("insert into config values(1,?,'')", [p["cfg"].to_string()])?;
            db.execute(
                "insert into users(login,name,hash,admin) values('demo','Demo desk','',1)",
                [],
            )?;
            for row in p["seed"].as_array().ok_or(anyhow!("Missing examples"))? {
                save(
                    &db,
                    "demo",
                    text(row, "kind"),
                    0,
                    row["data"].clone(),
                    true,
                    &p["cfg"],
                )?;
            }
            self.demo = Some(db);
            self.user = "demo".into();
            self.last = Instant::now();
        }
        if op == "lock" && !self.user.is_empty() && self.demo.is_none() {
            log(&self.db, &self.user, "Lock", 0)?;
        }
        if op == "lock" || self.last.elapsed().as_secs() >= 600 {
            self.user.clear();
            self.demo = None;
            self.preview = None
        }
        let demo = self.demo.is_some();
        let db = self.demo.as_ref().unwrap_or(&self.db);
        let mut cfg: V = serde_json::from_str(
            &db.query_row("select data from config", [], |r| r.get::<_, String>(0))
                .optional()?
                .unwrap_or("null".into()),
        )?;
        if cfg.is_null() {
            if op == "transferInspect" {
                self.preview = None;
                let Some(path) = rfd::FileDialog::new()
                    .add_filter("Transfer backup", &["ordesk"])
                    .pick_file()
                else {
                    return Ok(json!({"cancel":true}));
                };
                let org = transfer::inspect(&path, text(&p, "key"))?;
                self.preview = Some(path);
                return Ok(json!({"organization":org}));
            }
            if op == "transferImport" {
                let path = self
                    .preview
                    .take()
                    .ok_or(anyhow!("Select a transfer file first"))?;
                transfer::import(db, &path, text(&p, "key"), text(&p, "password"))?;
                return self.run(json!({"op":"state"}));
            }
            if op == "setup" {
                setup(db, &p)?;
                return self.run(json!({"op":"state"}));
            }
            db.execute_batch(
                "create table if not exists wizard(id integer primary key,data text)",
            )?;
            if op == "draft" {
                db.execute(
                    "insert or replace into wizard values(1,?)",
                    [p["cfg"].to_string()],
                )?;
            }
            let draft: V = serde_json::from_str(
                &db.query_row("select data from wizard", [], |r| r.get::<_, String>(0))
                    .optional()?
                    .unwrap_or("null".into()),
            )?;
            return Ok(json!({"setup":true,"draft":draft}));
        }
        let now = time::OffsetDateTime::now_utc().unix_timestamp();
        if op == "login" && !demo {
            let login = text(&p, "login");
            let (uid, h, admin, locked): (String, String, bool, i64) = db
                .query_row(
                    "select login,hash,admin,locked from users where login=? and active=1",
                    [login],
                    |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
                )
                .map_err(|_| anyhow!("Invalid account"))?;
            ensure!(locked <= now, "Too many attempts. Wait one minute.");
            let recover = p["recover"] == true && admin;
            let expected = if recover {
                db.query_row("select recovery from config", [], |r| r.get(0))?
            } else {
                h
            };
            if !matches(text(&p, "secret"), &expected) {
                db.execute("update users set failures=failures+1,locked=case when failures>=4 then ? else 0 end where login=?",(now+60,login))?;
                log(db, &uid, "Failed login", 0)?;
                bail!("Incorrect credentials")
            }
            let tx = db.unchecked_transaction()?;
            if recover {
                password(text(&p, "new"))?;
                tx.execute(
                    "update users set hash=? where login=?",
                    (hash(text(&p, "new"))?, &uid),
                )?;
                log(&tx, &uid, "Recovery", 0)?
            }
            tx.execute("update users set failures=0,locked=0 where login=?", [&uid])?;
            tx.execute("insert into records(kind,owner,data) select 'Shifts',?1,json_object('Name',?1,'Status','Active') where not exists(select 1 from records where owner=?1 and kind='Shifts' and data->>'Status' in ('Active','Break'))",[&uid])?;
            log(&tx, &uid, "Login", 0)?;
            tx.commit()?;
            self.user = uid;
            self.preview = None;
        }
        let u = &self.user;
        if u.is_empty() {
            return Ok(
                json!({"org":cfg["Organization"],"people":rows(db,"select json_object('id',login,'name',name,'shift',shift) from users where active=1 and admin=0")?}),
            );
        }
        if op != "state" {
            self.last = Instant::now()
        }
        let (admin, rights, name): (bool, String, String) = db.query_row(
            "select admin,rights,name from users where login=? and active=1",
            [u],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )?;
        let rights = resolve(&cfg, serde_json::from_str(&rights)?);
        let k = text(&p, "kind");
        let id = p["id"].as_i64().unwrap_or(0);
        let can = |action| allowed(&cfg, admin, &rights, k, action);
        match op {
            "demo" | "login" | "state" => {}
            "end" | "pause" | "resume" if !demo => {
                shifts::transition(db, u, op, text(&p, "note"))?;
                if op == "end" {
                    return self.run(json!({"op":"lock"}));
                }
            }
            "purge" | "anonymize" | "correctShift" | "reset" if admin && !demo => {
                maintenance::perform(db, &self.root, &self.key, u, &p)?;
                if op == "reset" {
                    self.user.clear();
                    self.preview = None;
                    return self.run(json!({"op":"state"}));
                }
            }
            "password" if admin && !demo => {
                let h: String =
                    db.query_row("select hash from users where login=?", [u], |r| r.get(0))?;
                ensure!(matches(text(&p, "current"), &h), "Incorrect password");
                password(text(&p, "next"))?;
                db.execute(
                    "update users set hash=? where login=?",
                    (hash(text(&p, "next"))?, u),
                )?;
                log(db, u, "Password updated", 0)?;
                return self.run(json!({"op":"lock"}));
            }
            "configure" if admin => {
                ensure!(
                    !text(&p["cfg"], "Organization").is_empty(),
                    "Organization required"
                );
                let location = cfg["backupLocation"].clone();
                cfg = p["cfg"].clone();
                cfg["backupLocation"] = location;
                db.execute("update config set data=?", [cfg.to_string()])?;
                log(db, u, "Configuration", 0)?
            }
            "account" if admin => {
                let a = &p["data"];
                let login = text(a, "Employee ID");
                let pass = text(a, "PIN");
                ensure!(
                    !login.is_empty() && !text(a, "Receptionist").is_empty(),
                    "Name and ID required"
                );
                if !pass.is_empty() {
                    pin(pass)?
                }
                let tx = db.unchecked_transaction()?;
                if !pass.is_empty() {
                    tx.execute("insert into users(login,name,hash) values(?,?,?) on conflict(login) do update set hash=excluded.hash,locked=0,failures=0 where admin=0",(login,text(a,"Receptionist"),hash(pass)?))?;
                }
                ensure!(tx.execute("update users set active=?,rights=?,name=?,shift=? where login=? and admin=0",(a["active"]==true,a["rights"].to_string(),text(a,"Receptionist"),text(a,"Shift"),login))?==1,"Check ID and PIN");
                log(&tx, u, &format!("Account {login}"), 0)?;
                tx.commit()?
            }
            "save" | "import" | "delete" | "restore" if can("view") && k != "Shifts" => {
                let tx = db.unchecked_transaction()?;
                if !can("sensitive") && k == "Documents" && id != 0 {
                    ensure!(!tx.prepare("select 1 from records where id=? and data->>'Classification'='Confidential'")?.exists([id])?,"Confidential")
                }
                match op {
                    "save" if can(if id == 0 { "create" } else { "edit" }) => {
                        let mut data = p["data"].clone();
                        ensure!(data.is_object(), "Invalid record");
                        if id == 0 {
                            if let Some(source) = p["source"].as_i64() {
                                data["Source ID"] = json!(source)
                            } else {
                                data.as_object_mut().unwrap().remove("Source ID");
                            }
                        } else {
                            let source: Option<i64> = tx.query_row(
                                "select data->>'Source ID' from records where id=? and kind=?",
                                (id, k),
                                |r| r.get(0),
                            )?;
                            if let Some(source) = source {
                                data["Source ID"] = json!(source)
                            } else {
                                data.as_object_mut().unwrap().remove("Source ID");
                            }
                        }
                        if k == "Queue" && data["Status"] == "Called" {
                            data["Called at"] =
                                json!(time::OffsetDateTime::now_utc().unix_timestamp())
                        }
                        let saved_id = save(&tx, u, k, id, data, admin, &cfg)?;
                        if matches!(k, "Queue" | "Visits" | "Appointments") {
                            links::synchronize(&tx, u, k, saved_id, &cfg, admin, &rights)?
                        }
                    }
                    "import" if can("create") && !matches!(k, "Bills" | "Payments" | "Cash") => {
                        let batch = p["batch"].as_array().ok_or(anyhow!("Invalid rows"))?;
                        ensure!((1..=5000).contains(&batch.len()), "Import 1 to 5000 rows");
                        for (i, d) in batch.iter().enumerate() {
                            ensure!(d["Source ID"].is_null(), "Cannot import internal links");
                            save(&tx, u, k, 0, d.clone(), admin, &cfg)
                                .map_err(|e| anyhow!("Import row {}: {e}", i + 1))?;
                        }
                    }
                    "delete" | "restore"
                        if can(op)
                            && !matches!(k, "Bills" | "Payments" | "Cash")
                            && (can("approve") || k != "Restrictions") =>
                    {
                        if op == "delete" {
                            ensure!(!tx.prepare("select 1 from records where data->>'Source ID'=? and deleted=0")?.exists([id])?,"Remove dependent records first");
                        }
                        if op == "restore" {
                            ensure!(!tx.prepare("select 1 from records a join records b on a.data->>'Source ID'=b.id where a.id=? and b.deleted=1")?.exists([id])?,"Restore the linked record first");
                        }
                        ensure!(
                            tx.execute(
                                "update records set deleted=? where id=? and kind=?",
                                (op == "delete", id, k)
                            )? == 1,
                            "Record missing"
                        );
                        log(&tx, u, &format!("{op} {k}"), id)?
                    }
                    _ => bail!("Permission denied"),
                }
                tx.commit()?
            }
            "checkout" if k == "Visits" && can("view") && can("edit") => {
                let tx = db.unchecked_transaction()?;
                for v in p["ids"].as_array().ok_or(anyhow!("Select visits"))? {
                    let id = v.as_i64().ok_or(anyhow!("Invalid selection"))?;
                    ensure!(tx.execute("update records set data=json_set(data,'$.Status','Checked out','$.Checkout',datetime('now','localtime')),updated=datetime('now','localtime') where id=? and kind='Visits' and deleted=0 and data->>'Status'='Checked in'",[id])?==1,"Selection changed. Review the register.");
                    log(&tx, u, "Check out", id)?;
                }
                tx.commit()?
            }
            "reverse" if admin && k == "Payments" && can("view") => {
                ledger::reverse(db, u, id, text(&p, "reason"), &cfg)?
            }
            "cancelBill" if admin && k == "Bills" && can("view") => {
                let reason = text(&p, "reason");
                ensure!(!reason.is_empty(), "Cancellation reason required");
                let tx = db.unchecked_transaction()?;
                ensure!(tx.execute("update records set data=json_set(data,'$.Status','Cancelled','$.Cancellation',?,'$.Balance',0), updated=datetime('now','localtime') where id=? and kind='Bills' and data->>'Status'='Due' and coalesce(data->>'Balance',data->>'Total minor')=data->>'Total minor'",(reason,id))?==1,"Refund all payments before cancellation");
                log(&tx, u, "Cancel bill", id)?;
                tx.commit()?
            }
            "transferCreate" if admin && !demo => {
                let h: String =
                    db.query_row("select hash from users where login=?", [u], |r| r.get(0))?;
                ensure!(matches(text(&p, "password"), &h), "Incorrect password");
                let Some(path) = rfd::FileDialog::new()
                    .add_filter("Transfer backup", &["ordesk"])
                    .set_file_name(format!("Transfer-{now}.ordesk"))
                    .save_file()
                else {
                    return Ok(json!({"cancel":true}));
                };
                let key = transfer::create(db, &path)?;
                log(db, u, "Encrypted transfer created", 0)?;
                return Ok(json!({"transfer":key}));
            }
            "attachment" if can("view") => {
                let data:String=db.query_row("select payload from attachments a join records r on r.id=a.record_id where r.id=? and kind=? and deleted=0 and (? or coalesce(data->>'Classification','')<>'Confidential')",(id,k,can("sensitive")),|r|r.get(0)).map_err(|_|anyhow!("Attachment unavailable"))?;
                log(db, u, "Access attachment", id)?;
                return Ok(json!({"payload":data}));
            }
            "activity" => return Ok(json!({"active":true})),
            "location" if admin && !demo => {
                if p["clear"] == true {
                    cfg["backupLocation"] = V::Null
                } else {
                    let Some(dir) = rfd::FileDialog::new().pick_folder() else {
                        return Ok(json!({"cancel":true}));
                    };
                    let target = dir.join(format!("OpenReception-{:016x}", rand::random::<u64>()));
                    std::fs::create_dir(&target)?;
                    cfg["backupLocation"] = json!(target);
                }
                db.execute("update config set data=?", [cfg.to_string()])?;
                log(db, u, "Backup destination updated", 0)?;
            }
            "backup" if admin && !demo => {
                if let Some(path) = rfd::FileDialog::new()
                    .set_file_name(format!("Desk-{now}.db"))
                    .save_file()
                {
                    backup(db, &path, &self.key)?;
                    log(db, u, "Backup verified", 0)?;
                    return Ok(json!({"ok":true}));
                }
            }
            "preview" if admin && !demo => {
                self.preview = None;
                if let Some(path) = rfd::FileDialog::new().pick_file() {
                    let org = verify(&path, &self.key)?;
                    self.preview = Some(path);
                    return Ok(json!({"preview":org}));
                }
            }
            "recover" if admin && !demo => {
                let path = self.preview.take().ok_or(anyhow!("Select backup"))?;
                ensure!(
                    matches(
                        text(&p, "secret"),
                        &db.query_row("select hash from users where login=?", [u], |r| r
                            .get::<_, String>(0))?
                    ),
                    "Incorrect password"
                );
                backup(db, &self.root.join(format!("before-{now}.db")), &self.key)?;
                restore(db, &path, &self.key)?;
                db.execute(
                    "update config set data=json_remove(data,'$.backupLocation')",
                    [],
                )?;
                log(db, u, "Restore", 0)?;
                return self.run(json!({"op":"lock"}));
            }
            "pdf" if can("view") && can("export") => {}
            "export" | "print" if can("view") && can(op) => {}
            _ => bail!("Permission denied"),
        }
        let mut records=rows(db,"select json_object('id',id,'kind',kind,'owner',owner,'created',created,'updated',updated,'deleted',deleted,'data',json(data)) from records order by id desc")?;
        records.retain(|r| {
            let m = text(r, "kind");
            allowed(&cfg, admin, &rights, m, "view")
                && (allowed(&cfg, admin, &rights, m, "sensitive")
                    || r["data"]["Classification"] != "Confidential")
                && (r["deleted"] == 0 || allowed(&cfg, admin, &rights, m, "restore"))
        });
        if matches!(op, "export" | "print" | "pdf") {
            let ids = p["ids"]
                .as_array()
                .ok_or(anyhow!("Choose records"))?
                .iter()
                .filter_map(V::as_i64)
                .collect::<std::collections::HashSet<_>>();
            records.retain(|r| {
                r["kind"] == k
                    && r["deleted"] == 0
                    && r["id"].as_i64().is_some_and(|id| ids.contains(&id))
            });
            ensure!(
                records.len() == ids.len(),
                "Selection contains unavailable records"
            );
            ensure!(!records.is_empty(), "No matching records");
            if op == "export" && !reports::write(&records, text(&p, "format"), k)? {
                return Ok(json!({"cancel":true}));
            }
            log(db, u, &format!("{op} {k}"), id)?;
            return Ok(json!({"ok":true}));
        }
        let mut out = json!({"cfg":cfg,"user":u,"name":name,"admin":admin,"rights":rights,"demo":demo,"rows":records});
        if !demo && op == "state" && self.scheduled(false).is_err() {
            out["backupError"] = json!(true)
        }
        if admin {
            out["accounts"]=json!(rows(db,"select json_object('Employee ID',login,'Receptionist',name,'Shift',shift,'active',json(iif(active,'true','false')),'rights',json(rights)) from users where admin=0")?);
            out["audit"]=json!(rows(db,"select json_object('id',id,'owner',actor,'created',created,'data',json_object('Name',event,'Record',record)) from audit order by id desc limit 2000")?);
        }
        Ok(out)
    }
}
#[tauri::command]
fn remind(window: tauri::WebviewWindow) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Access denied".into());
    }
    window
        .request_user_attention(Some(tauri::UserAttentionType::Informational))
        .map_err(|e| e.to_string())
}
#[tauri::command]
async fn request(
    window: tauri::WebviewWindow,
    p: V,
    state: tauri::State<'_, Mutex<Desk>>,
) -> Result<V, String> {
    if window.label() != "main" {
        return Err("Desk access denied".into());
    }
    state
        .lock()
        .map_err(|_| "Restart the desk")?
        .run(p)
        .map_err(|e| e.to_string())
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_focus();
            }
        }))
        .setup(|app| {
            let dir = std::env::current_exe()?.parent().unwrap().to_owned();
            let root = if dir.join("portable.ini").is_file() {
                dir.join("Workspace")
            } else {
                app.path().app_local_data_dir()?
            };
            let (db,key)=open(&root).inspect_err(|_|{rfd::MessageDialog::new().set_title("OpenReception").set_description("Could not open the encrypted workspace. Verify your Windows account, free space and folder access. Preserve desk.db and desk.key before attempting repairs.").set_level(rfd::MessageLevel::Error).show();})?;
            app.manage(Mutex::new(Desk {
                db,
                key,
                root,
                user: String::new(),
                last: Instant::now(),
                demo: None,
                preview: None,
            }));
            Ok(())
        })
        .on_window_event(|w, event| {
if w.label()!="main"{return}
if matches!(event,tauri::WindowEvent::Destroyed){if let Some(other)=w.get_webview_window("lobby"){let _=other.destroy();}}
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let state = w.state::<Mutex<Desk>>();
                if let Ok(desk) = state.lock() {
                    if desk.scheduled(true).is_err()
                        && rfd::MessageDialog::new()
                            .set_title("Backup failed")
                            .set_description(
                                "Unable to create exit backup. Close without a new backup?",
                            )
                            .set_buttons(rfd::MessageButtons::YesNo)
                            .show()
                            != rfd::MessageDialogResult::Yes
                    {
                        api.prevent_close()
                    }
                };
            }
        })
        .invoke_handler(tauri::generate_handler![request, pdf::render_pdf,lobby::lobby,remind])
        .run(tauri::generate_context!())
        .expect("Unable to open local workspace")
}
#[cfg(test)]
mod tests;
