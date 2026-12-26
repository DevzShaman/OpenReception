use super::*;
pub fn text<'a>(d: &'a V, k: &str) -> &'a str {
    d[k].as_str().unwrap_or("").trim()
}
pub fn password(s: &str) -> Result<()> {
    ensure!(
        s.chars().count() >= 12
            && s.chars().any(char::is_alphabetic)
            && s.chars().any(char::is_numeric),
        "Use at least 12 characters with letters and numbers"
    );
    Ok(())
}
pub fn pin(s: &str) -> Result<()> {
    ensure!(
        (6..=12).contains(&s.len()) && s.bytes().all(|c| c.is_ascii_digit()),
        "Use 6 to 12 digits"
    );
    Ok(())
}
pub fn log(db: &Connection, user: &str, event: &str, id: i64) -> Result<()> {
    db.execute(
        "insert into audit(actor,event,record) values(?,?,?)",
        (user, event, id),
    )?;
    Ok(())
}
fn resolved_for(db: &Connection, user: &str, cfg: &V) -> Result<V> {
    let raw: String = db.query_row("select rights from users where login=?", [user], |r| {
        r.get(0)
    })?;
    Ok(resolve(cfg, serde_json::from_str(&raw)?))
}
pub fn resolve(cfg: &V, overrides: V) -> V {
    let mut rights = cfg["groups"][overrides["$group"][0].as_str().unwrap_or("")]
        .as_object()
        .cloned()
        .unwrap_or_default();
    if let Some(items) = overrides.as_object() {
        for (k, v) in items {
            if !k.starts_with('$') {
                rights.insert(k.clone(), v.clone());
            }
        }
    }
    V::Object(rights)
}
pub fn allowed(cfg: &V, admin: bool, rights: &V, k: &str, action: &str) -> bool {
    if k == "Shifts" {
        return action == "view" || admin && matches!(action, "print" | "export");
    }
    if cfg["modules"][k] != true {
        return false;
    }
    admin
        || rights[k]
            .as_array()
            .is_some_and(|a| a.iter().any(|v| v == action))
}
pub fn amount(d: &V, k: &str) -> Result<i64> {
    let s = text(d, k);
    let (whole, frac) = s.split_once('.').unwrap_or((s, ""));
    ensure!(
        !whole.is_empty()
            && frac.len() <= 2
            && whole
                .bytes()
                .chain(frac.bytes())
                .all(|b| b.is_ascii_digit()),
        "Enter a positive amount with up to two decimal places"
    );
    let value = whole.parse::<i64>()?;
    ensure!(value <= 100000000, "Amount too large");
    Ok(value * 100 + format!("{frac:0<2}").parse::<i64>()?)
}
fn item_total(d: &V, suffix: &str) -> Result<i64> {
    let qty = text(d, &format!("Quantity{suffix}"))
        .parse::<i64>()
        .unwrap_or(0);
    ensure!((1..=10000).contains(&qty), "Invalid quantity");
    let net =
        amount(d, &format!("Price{suffix}"))? * qty - amount(d, &format!("Discount{suffix}"))?;
    let tax = amount(d, &format!("Tax %{suffix}"))?;
    ensure!(net > 0 && tax <= 10000, "Check discount and tax");
    Ok(net + (net * tax + 5000) / 10000)
}
pub fn save(
    db: &Connection,
    user: &str,
    k: &str,
    id: i64,
    mut d: V,
    admin: bool,
    cfg: &V,
) -> Result<i64> {
    ensure!(
        d.is_object() && !text(&d, "Name").is_empty(),
        "Name or title required"
    );
    ensure!(d.to_string().len() < 6_000_000, "Record too large");
    ensure!(
        k != "Shifts" && (id == 0 || !matches!(k, "Bills" | "Payments")),
        "Protected record"
    );
    if k == "Restrictions" && !admin {
        ensure!(
            allowed(cfg, false, &resolved_for(db, user, cfg)?, k, "approve"),
            "Approval permission required"
        )
    }
    if k == "Documents"
        && !admin
        && !allowed(cfg, false, &resolved_for(db, user, cfg)?, k, "sensitive")
    {
        ensure!(
            d["Classification"] != "Confidential",
            "Administrator required"
        )
    }
    for f in text(&cfg["fields"], k).split(',').map(str::trim) {
        if let Some(label) = f.strip_suffix('*') {
            ensure!(!text(&d, label).is_empty(), "Required field missing")
        }
    }
    if let Some(extra) = cfg["extras"][k].as_array() {
        for f in extra {
            let label = text(f, "label");
            let condition = text(f, "when");
            if f["hidden"] == true
                || (!condition.is_empty() && text(&d, condition) != text(f, "equals"))
            {
                continue;
            }
            if d[label].is_null() && !text(f, "initial").is_empty() {
                d[label] = f["initial"].clone()
            }
            let value = text(&d, label);
            if f["required"] == true {
                ensure!(
                    !value.is_empty() && (f["type"] != "checkbox" || value == "Yes"),
                    "Complete {label}"
                )
            }
            if value.is_empty() {
                continue;
            }
            let valid = match text(f, "type") {
                "email" => value.contains('@'),
                "number" => value.parse::<i64>().is_ok(),
                "decimal" => value.parse::<f64>().is_ok_and(f64::is_finite),
                "currency" => amount(&d, label).is_ok(),
                "date" => time::Date::parse(
                    value,
                    time::macros::format_description!("[year]-[month]-[day]"),
                )
                .is_ok(),
                "dropdown" => text(f, "options").split(',').any(|s| s.trim() == value),
                _ => true,
            };
            ensure!(valid, "Check {label}")
        }
    }
    let now = db.query_row("select datetime('now','localtime')", [], |r| {
        r.get::<_, String>(0)
    })?;
    match k {
        "Appointments" | "Bookings" if d["Status"] != "Cancelled" => {
            let resource = text(&d, "Assigned");
            let start = text(&d, "Start");
            let end = text(&d, "End");
            ensure!(
                !resource.is_empty()
                    && start < end
                    && time::PrimitiveDateTime::parse(
                        start,
                        time::macros::format_description!("[year]-[month]-[day]T[hour]:[minute]")
                    )
                    .is_ok()
                    && time::PrimitiveDateTime::parse(
                        end,
                        time::macros::format_description!("[year]-[month]-[day]T[hour]:[minute]")
                    )
                    .is_ok(),
                "Choose a resource and valid time range"
            );
            ensure!(
                !text(cfg, "Holidays")
                    .split(',')
                    .any(|v| v.trim() == &start[..10]),
                "This date is a holiday"
            );
            if let Some((a, b)) = text(cfg, "Hours").split_once(['–', '-']) {
                if time::Time::parse(
                    a.trim(),
                    time::macros::format_description!("[hour]:[minute]"),
                )
                .is_ok()
                    && time::Time::parse(
                        b.trim(),
                        time::macros::format_description!("[hour]:[minute]"),
                    )
                    .is_ok()
                    && a.trim() < b.trim()
                {
                    ensure!(
                        start.len() == 16
                            && end.len() == 16
                            && start[..10] == end[..10]
                            && &start[11..] >= a.trim()
                            && &end[11..] <= b.trim(),
                        "Outside working hours"
                    )
                }
            }
            ensure!(!db.prepare("select 1 from records where kind=? and id<>? and deleted=0 and data->>'Status'<>'Cancelled' and lower(trim(data->>'Assigned'))=lower(?) and data->>'Start'<? and data->>'End'>?")?.exists((k,id,resource,end,start))?,"Schedule conflict for this resource");
        }
        "Visits" => {
            if d["Status"] == "Checked out" {
                d["Checkout"] = json!(now)
            } else {
                d["Checkout"] = V::Null
            }
        }
        "Bills" => {
            let mut total = item_total(&d, "")?;
            let count = d["Items"].as_u64().unwrap_or(1);
            ensure!((1..=30).contains(&count), "Use 1 to 30 services");
            for n in 2..=count {
                total += item_total(&d, &format!(" {n}"))?;
            }
            d["Total minor"] = json!(total);
            d["Balance"] = json!(total);
            d["Status"] = json!("Due");
        }
        "Cash" => ledger::cash(db, user, id, &mut d)?,
        "Payments" => {
            ensure!(d["Reversal of"].is_null(), "Invalid adjustment");
            ensure!(
                matches!(text(&d, "Status"), "Received" | "Refund")
                    && !text(&d, "Method").is_empty(),
                "Select a payment type and method"
            );
            if d["Method"] == "Cash" && cfg["modules"]["Cash"] == true {
                ensure!(db.prepare("select 1 from records where kind='Cash' and deleted=0 and data->>'Status'='Open'")?.exists([])?,"Open the cash drawer before posting cash")
            }

            let bill = text(&d, "Bill ID")
                .parse::<i64>()
                .map_err(|_| anyhow!("Enter a bill number"))?;
            let (total,paid):(i64,i64)=db.query_row("select data->>'Total minor',coalesce((select sum(data->>'Signed minor') from records where kind='Payments' and cast(data->>'Bill ID' as integer)=?),0) from records where kind='Bills' and id=?",(bill,bill),|r|Ok((r.get(0)?,r.get(1)?))).map_err(|_|anyhow!("Bill not found"))?;
            ensure!(
                !db.prepare("select 1 from records where id=? and data->>'Status'='Cancelled'")?
                    .exists([bill])?,
                "Bill cancelled"
            );
            let value = amount(&d, "Amount")?;
            ensure!(value > 0, "Enter amount");
            let signed = if d["Status"] == "Refund" {
                ensure!(
                    (admin || allowed(cfg, false, &resolved_for(db, user, cfg)?, k, "refund"))
                        && !text(&d, "Notes").is_empty(),
                    "Refund permission and a reason are required"
                );
                -value
            } else {
                value
            };
            ensure!(
                (0..=total).contains(&(paid + signed)),
                "Amount exceeds balance"
            );
            d["Signed minor"] = json!(signed);
            db.execute("update records set data=json_set(data,'$.Status',?,'$.Balance',?), updated=datetime('now','localtime') where id=?",(if total==paid+signed{"Paid"}else{"Due"},total-paid-signed,bill))?;
        }
        _ => {}
    }
    let attachment = d.as_object_mut().and_then(|o| o.remove("Attachment"));
    if let Some(ref value) = attachment {
        ensure!(
            value
                .as_str()
                .is_some_and(|s| s.starts_with("data:") && s.contains(";base64,"))
                && !text(&d, "Filename").is_empty(),
            "Invalid attachment"
        )
    }
    let n = if id == 0 {
        db.execute(
            "insert into records(kind,data,owner) values(?,?,?)",
            (k, d.to_string(), user),
        )?;
        db.last_insert_rowid()
    } else {
        ensure!(db.execute("update records set data=?,updated=datetime('now','localtime') where kind=? and id=? and deleted=0",(d.to_string(),k,id))?==1,"Record missing");
        id
    };
    if let Some(v) = attachment {
        db.execute("insert into attachments(record_id,payload) values(?,?) on conflict(record_id) do update set payload=excluded.payload",(n,v.as_str()))?;
    }
    log(
        db,
        user,
        &format!("{} {k}", if id == 0 { "Create" } else { "Edit" }),
        n,
    )?;
    Ok(n)
}
