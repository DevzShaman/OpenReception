use super::*;
#[test]
fn workflow() -> Result<()> {
    let root = std::env::temp_dir().join(format!("desk-{}", rand::random::<u64>()));
    let (db, key) = open(&root)?;
    let mut d = Desk {
        db,
        key,
        root: root.clone(),
        last: Instant::now(),
        user: String::new(),
        demo: None,
        preview: None,
    };
    let cfg = json!({"Organization":"Sample","modules":{"Visits":true,"Appointments":true,"Bills":true,"Payments":true}});
    let pass = "Testing123456";
    d.run(json!({"op":"setup","cfg":cfg,"Username":"boss","Employee ID":"one","Administrator":"Test","Receptionist":"Desk","Password":pass,"PIN":"123456","Recovery":"a".repeat(32),"rights":{"Visits":["view","create"]}}))?;
    assert!(d
        .run(json!({"op":"login","login":"one","secret":"000000"}))
        .is_err());
    d.run(json!({"op":"login","login":"one","secret":"123456"}))?;
    assert!(d.run(json!({"op":"configure","cfg":cfg})).is_err());
    let state =
        d.run(json!({"op":"save","kind":"Visits","data":{"Name":"Sample","Status":"Checked in"}}))?;
    let id = &state["rows"][0]["id"];
    assert!(d
        .run(json!({"op":"delete","kind":"Visits","id":id}))
        .is_err());
    d.run(json!({"op":"login","login":"boss","secret":pass}))?;
    let ap = json!({"op":"save","kind":"Appointments","data":{"Name":"A","Status":"Scheduled","Assigned":"D","Start":"2026-01-01T10:00","End":"2026-01-01T11:00"}});
    d.run(ap.clone())?;
    assert!(d.run(ap).is_err());
    let bill=d.run(json!({"op":"save","kind":"Bills","data":{"Name":"A","Quantity":"2","Price":"10.50","Discount":"1","Tax %":"5"}}))?;
    assert_eq!(bill["rows"][0]["data"]["Total minor"], 2100);
    let pay = json!({"op":"save","kind":"Payments","data":{"Name":"A","Amount":"20","Method":"Cash","Status":"Received","Bill ID":bill["rows"][0]["id"].to_string()}});
    d.run(pay.clone())?;
    assert!(d.run(pay).is_err());
    d.db.execute(
        "update config set data=json_set(data,'$.backupHours',24)",
        [],
    )?;
    d.scheduled(false)?;
    d.scheduled(false)?;
    assert_eq!(std::fs::read_dir(root.join("Snapshots"))?.count(), 1);
    let bill_id = &bill["rows"][0]["id"];
    let cancel = json!({"op":"cancelBill","kind":"Bills","id":bill_id,"reason":"Duplicate"});
    assert!(d.run(cancel.clone()).is_err());
    let refund = json!({"op":"save","kind":"Payments","data":{"Name":"A","Amount":"20","Method":"Cash","Status":"Refund","Notes":"Duplicate","Bill ID":bill_id.to_string()}});
    d.run(refund.clone())?;
    assert!(d.run(refund).is_err());
    d.run(cancel)?;
    let multiple=d.run(json!({"op":"save","kind":"Bills","data":{"Name":"B","Items":2,"Quantity":"1","Price":"1.99","Discount":"0","Tax %":"0","Quantity 2":"2","Price 2":"0.50","Discount 2":"0","Tax % 2":"1"}}))?;
    assert_eq!(multiple["rows"][0]["data"]["Total minor"], 300);
    let file = root.join("safe.db");
    backup(&d.db, &file, &d.key)?;
    assert!(verify(&file, "bad").is_err());
    assert!(!std::fs::read(root.join("desk.db"))?.starts_with(b"SQLite"));
    d.run(json!({"op":"delete","kind":"Visits","id":id}))?;
    restore(&d.db, &file, &d.key)?;
    assert_eq!(
        d.db.query_row("select sum(deleted) from records", [], |r| r
            .get::<_, i64>(0))?,
        0
    );
    for ext in ["xlsx", "csv"] {
        reports::generate(
            bill["rows"].as_array().unwrap(),
            ext,
            root.join(format!("report.{ext}")),
        )?;
    }
    if let Some(target) = std::env::var_os("OPENRECEPTION_TEST_REPORTS") {
        for ext in ["csv", "xlsx"] {
            let path = PathBuf::from(&target).join(format!("sample.{ext}"));
            reports::generate(
                &[
                    json!({"id":100,"created":"2026-04-05","owner":"Desk","data":{"Name":"मीरा","Company":"=unsafe","Status":"Checked in"}}),
                ],
                ext,
                path,
            )?;
        }
    }
    let bad = root.join("damaged.db");
    std::fs::write(&bad, b"damaged")?;
    assert!(restore(&d.db, &bad, &d.key).is_err());
    let saved = d.run(json!({"op":"state"}))?;
    let mut changed = cfg.clone();
    changed["modules"]["Visits"] = json!(false);
    assert!(!d.run(json!({"op":"configure","cfg":changed}))?["rows"]
        .as_array()
        .unwrap()
        .iter()
        .any(|r| r["kind"] == "Visits"));
    d.run(json!({"op":"configure","cfg":cfg}))?;
    let mut custom = cfg.clone();
    custom["extras"] =
        json!({"Visits":[{"label":"Gate","type":"dropdown","required":true,"options":"A,B"}]});
    d.run(json!({"op":"configure","cfg":custom}))?;
    assert!(d
        .run(json!({"op":"save","kind":"Visits","data":{"Name":"Test","Gate":"Unknown"}}))
        .is_err());
    d.run(json!({"op":"configure","cfg":cfg}))?;
    let batch = json!({"op":"import","kind":"Visits","batch":[{"Name":"Test"},{"Name":""}]});
    assert!(d.run(batch).is_err());
    assert_eq!(d.run(json!({"op":"state"}))?["rows"], saved["rows"]);
    d.run(json!({"op":"checkout","kind":"Visits","ids":[id]}))?;
    assert_eq!(
        d.db.query_row(
            "select data->>'Status' from records where kind='Visits'",
            [],
            |r| r.get::<_, String>(0)
        )?,
        "Checked out"
    );
    d.run(json!({"op":"lock"}))?;
    for _ in 0..5 {
        assert!(d
            .run(json!({"op":"login","login":"one","secret":"000000"}))
            .is_err())
    }
    d.run(json!({"op":"login","login":"boss","recover":true,"secret":"a".repeat(32),"new":"AnotherPassword123"}))?;
    d.last = Instant::now() - std::time::Duration::from_secs(605);
    assert!(d.run(json!({"op":"state"}))?["user"].is_null());
    drop(d);
    let (reopened, again) = open(&root)?;
    assert!(
        reopened.query_row("select locked from users where login='one'", [], |r| r
            .get::<_, i64>(0))?
            > time::OffsetDateTime::now_utc().unix_timestamp()
    );
    drop(reopened);
    assert_eq!(again.len(), 64);
    std::fs::remove_dir_all(root)?;
    Ok(())
}
#[test]
fn upgrade_and_transfer() -> Result<()> {
    let root = std::env::temp_dir().join(format!("upgrade-{}", rand::random::<u64>()));
    let (db, key) = open(&root)?;
    db.execute_batch("drop table attachments;pragma user_version=1")?;
    let pass = "OnlyForTest123";
    setup(
        &db,
        &json!({"cfg":{"Organization":"Example"},"Username":"owner","Employee ID":"desk","Administrator":"Owner","Receptionist":"Desk","Password":pass,"PIN":"654321","Recovery":"b".repeat(36)}),
    )?;
    db.execute("insert into records(kind,owner,data) values('Documents','owner',?)",[json!({"Name":"Entry","Filename":"hello.txt","Attachment":"data:text/plain;base64,SGk="}).to_string()])?;
    drop(db);
    let (db, _) = open(&root)?;
    let safety = std::fs::read_dir(&root)?
        .flatten()
        .find(|x| x.file_name().to_string_lossy().starts_with("pre-v2"))
        .unwrap()
        .path();
    restore(&db, &safety, &key)?;
    assert_eq!(
        db.query_row("pragma user_version", [], |r| r.get::<_, i64>(0))?,
        2
    );
    let file = root.join("external.ordesk");
    let transfer_key = transfer::create(&db, &file)?;
    assert_ne!(transfer_key, key);
    assert!(transfer::inspect(&file, &key).is_err());
    let other = root.join("other");
    let (target, another) = open(&other)?;
    assert_ne!(key, another);
    assert!(transfer::import(&target, &file, &transfer_key, "bad").is_err());
    transfer::import(&target, &file, &transfer_key, pass)?;
    assert!(transfer::import(&target, &file, &transfer_key, pass).is_err());
    drop(target);
    drop(db);
    let (target, _) = open(&other)?;
    assert_eq!(target.query_row("select payload from attachments join records on records.id=attachments.record_id where json_type(data,'$.Attachment') is null",[],|r|r.get::<_,String>(0))?,"data:text/plain;base64,SGk=");
    drop(target);
    std::fs::remove_dir_all(root)?;
    Ok(())
}
#[test]
fn reconcile() -> Result<()> {
    let db = Connection::open_in_memory()?;
    db.execute_batch(include_str!("schema.sql"))?;
    db.execute_batch(include_str!("v2.sql"))?;
    db.execute(
        "insert into users(login,name,hash) values('tester','Desk','')",
        [],
    )?;
    let cfg = json!({"modules":{"Cash":true}});
    let drawer = json!({"Name":"Morning","Opening":"100"});
    save(&db, "tester", "Cash", 0, drawer.clone(), true, &cfg)?;
    assert!(save(&db, "tester", "Cash", 0, drawer, true, &cfg).is_err());
    save(
        &db,
        "tester",
        "Bills",
        0,
        json!({"Name":"Test","Quantity":"1","Price":"50","Discount":"0","Tax %":"0"}),
        true,
        &cfg,
    )?;
    let pay =
        json!({"Name":"Test","Amount":"20","Method":"Cash","Status":"Received","Bill ID":"2"});
    save(&db, "tester", "Payments", 0, pay.clone(), true, &cfg)?;
    ledger::reverse(&db, "tester", 3, "Correction", &cfg)?;
    assert!(ledger::reverse(&db, "tester", 3, "Again", &cfg).is_err());
    save(&db, "tester", "Payments", 0, pay.clone(), true, &cfg)?;
    assert!(save(
        &db,
        "tester",
        "Cash",
        1,
        json!({"Name":"Morning","Counted":"119"}),
        true,
        &cfg
    )
    .is_err());
    save(
        &db,
        "tester",
        "Cash",
        1,
        json!({"Name":"Morning","Counted":"119","Notes":"Short"}),
        true,
        &cfg,
    )?;
    assert_eq!(
        db.query_row(
            "select data->>'Variance minor' from records where id=1",
            [],
            |r| r.get::<_, i64>(0)
        )?,
        -100
    );
    assert!(save(&db, "tester", "Payments", 0, pay, true, &cfg).is_err());
    Ok(())
}
#[test]
fn shift_privacy_and_reset() -> Result<()> {
    let root = std::env::temp_dir().join(format!("maint-{}", rand::random::<u64>()));
    let (db, key) = open(&root)?;
    let password = "ExampleOnly42";
    setup(
        &db,
        &json!({"cfg":{"Organization":"Example","modules":{"Contacts":true}},"Username":"owner","Employee ID":"desk","Administrator":"Owner","Receptionist":"Desk","Password":password,"PIN":"654321","Recovery":"b".repeat(36)}),
    )?;
    let mut desk = Desk {
        db,
        key,
        root: root.clone(),
        last: Instant::now(),
        user: String::new(),
        demo: None,
        preview: None,
    };
    let login = json!({"op":"login","login":"owner","secret":password});
    desk.run(login.clone())?;
    desk.run(json!({"op":"pause"}))?;
    assert!(desk.run(json!({"op":"pause"})).is_err());
    desk.run(json!({"op":"lock"}))?;
    let resumed = desk.run(login.clone())?;
    assert_eq!(resumed["rows"].as_array().unwrap().len(), 1);
    assert_eq!(resumed["rows"][0]["data"]["Status"], "Break");
    desk.run(json!({"op":"resume"}))?;
    desk.run(json!({"op":"end","note":"Desk clear"}))?;
    let state = desk.run(login)?;
    assert_eq!(state["rows"][1]["data"]["Handover"], "Desk clear");
    let row=desk.run(json!({"op":"save","kind":"Contacts","data":{"Name":"A","Filename":"a.txt","Attachment":"data:text/plain;base64,QQ=="}}))?;
    let id = &row["rows"][0]["id"];
    assert!(row["rows"][0]["data"]["Attachment"].is_null());
    assert!(desk
        .run(json!({"op":"anonymize","password":"wrong","reason":"Test","id":id}))
        .is_err());
    desk.run(json!({"op":"anonymize","password":password,"reason":"Test","id":id}))?;
    assert!(desk
        .run(json!({"op":"attachment","id":id,"kind":"Contacts"}))
        .is_err());
    desk.run(json!({"op":"delete","kind":"Contacts","id":id}))?;
    desk.run(json!({"op":"purge","password":password,"reason":"Test","id":id}))?;
    assert!(desk
        .run(json!({"op":"reset","reason":"Test","password":password}))
        .is_err());
    assert_eq!(desk.run(json!({"op":"reset","reason":"Test","password":password,"confirmation":"RESET WORKSPACE"}))?["setup"],true);
    let safety = std::fs::read_dir(&root)?
        .flatten()
        .find(|e| e.file_name().to_string_lossy().starts_with("before-reset"))
        .unwrap()
        .path();
    assert_eq!(verify(&safety, &desk.key)?, "Example");
    drop(desk);
    std::fs::remove_dir_all(root)?;
    Ok(())
}
#[test]
fn workload() -> Result<()> {
    let root = std::env::temp_dir().join(format!("bench-{}", rand::random::<u64>()));
    let start = Instant::now();
    let (db, key) = open(&root)?;
    let init = start.elapsed();
    setup(
        &db,
        &json!({"cfg":{"Organization":"Example","modules":{"Visits":true}},"Username":"owner","Employee ID":"desk","Administrator":"Owner","Receptionist":"Desk","Password":"ExampleOnly42","PIN":"654321","Recovery":"b".repeat(36)}),
    )?;
    let start = Instant::now();
    db.execute_batch("with recursive seq(i) as (values(1) union all select i+1 from seq where i<10000) insert into records(kind,owner,data) select 'Visits','desk',json_object('Name','Visitor '||i,'Phone','555'||i,'Status','Checked out','Department','Front office') from seq;")?;
    let writes = start.elapsed();
    let mut desk = Desk {
        db,
        key,
        root: root.clone(),
        last: Instant::now(),
        user: "owner".into(),
        demo: None,
        preview: None,
    };
    let start = Instant::now();
    let state = desk.run(json!({"op":"state"}))?;
    let read = start.elapsed();
    assert_eq!(state["rows"].as_array().unwrap().len(), 10000);
    println!("BENCH encrypted create {init:?}, 10000 synthetic rows via one insert {writes:?}, state assembly {read:?}, payload {} bytes",state.to_string().len());
    drop(desk);
    std::fs::remove_dir_all(root)?;
    Ok(())
}
#[test]
fn queue_sync_and_lobby() -> Result<()> {
    let db = Connection::open_in_memory()?;
    db.execute_batch(include_str!("schema.sql"))?;
    db.execute_batch(include_str!("v2.sql"))?;
    db.execute(
        "insert into users(login,name,hash,admin) values('tester','Desk','',1)",
        [],
    )?;
    db.execute(
        "insert into config values(1,?,'')",
        [json!({"modules":{"Queue":true,"Appointments":true}}).to_string()],
    )?;
    let mut d = Desk {
        db,
        key: String::new(),
        root: PathBuf::new(),
        last: Instant::now(),
        user: "tester".into(),
        demo: None,
        preview: None,
    };
    log(&d.db, "tester", "Test event", 0)?;
    let ap=d.run(json!({"op":"save","kind":"Appointments","data":{"Name":"Sensitive","Assigned":"Room 1","Status":"Scheduled","Start":"2026-12-10T10:00","End":"2026-12-10T11:00"}}))?;
    let source = &ap["rows"][0]["id"];
    let token = json!({"op":"save","kind":"Queue","source":source,"data":{"Name":"Sensitive","Status":"Waiting"}});
    let queue = d.run(token.clone())?;
    assert_eq!(queue["rows"][1]["data"]["Status"], "Waiting");
    assert!(d.run(token).is_err());
    let id = queue["rows"][0]["id"].as_i64().unwrap();
    let state = d.run(
        json!({"op":"save","kind":"Queue","id":id,"data":{"Name":"Sensitive","Status":"Called"}}),
    )?;
    assert_eq!(state["rows"][1]["data"]["Status"], "In progress");
    assert_eq!(lobby::tokens(&d)?, vec![id]);
    d.run(json!({"op":"lock"}))?;
    assert!(lobby::tokens(&d).is_err());
    Ok(())
}
#[test]
fn group_overrides_and_confidentiality() -> Result<()> {
    let db = Connection::open_in_memory()?;
    db.execute_batch(include_str!("schema.sql"))?;
    db.execute_batch(include_str!("v2.sql"))?;
    let cfg = json!({"Organization":"Test","modules":{"Documents":true,"Queue":true},"groups":{"desk":{"Documents":["view","sensitive"],"Queue":["view"]}}});
    setup(
        &db,
        &json!({"cfg":cfg,"Username":"owner","Administrator":"Owner","Password":"ExampleOnly42","Employee ID":"lead","Receptionist":"Lead","PIN":"121212","rights":{"$group":["desk"]},"team":[{"Employee ID":"second","PIN":"212121","Receptionist":"Other","rights":{"$group":["desk"],"Documents":["view"]}}],"Recovery":"b".repeat(36)}),
    )?;
    let id = save(
        &db,
        "owner",
        "Documents",
        0,
        json!({"Name":"Private","Classification":"Confidential","Filename":"x.txt","Attachment":"data:text/plain;base64,QQ=="}),
        true,
        &cfg,
    )?;
    let mut desk = Desk {
        db,
        key: String::new(),
        root: PathBuf::new(),
        last: Instant::now(),
        user: String::new(),
        demo: None,
        preview: None,
    };
    let login = desk.run(json!({"op":"login","login":"lead","secret":"121212"}))?;
    assert!(login["rows"]
        .as_array()
        .unwrap()
        .iter()
        .any(|r| r["id"] == id));
    assert!(lobby::tokens(&desk).is_ok());
    let read = json!({"op":"attachment","kind":"Documents","id":id});
    assert!(desk.run(read.clone()).is_ok());
    desk.run(json!({"op":"lock"}))?;
    let login = desk.run(json!({"op":"login","login":"second","secret":"212121"}))?;
    assert!(!login["rows"]
        .as_array()
        .unwrap()
        .iter()
        .any(|r| r["id"] == id));
    assert!(desk.run(read).is_err());
    Ok(())
}

#[test]
fn setup_password_length() {
    assert!(password("कखगघङ1").is_err());
    assert!(password("abcdefghijk1").is_ok());
    assert!(password("abcdefghijkl").is_err());
    assert!(password("123456789012").is_err());
}
