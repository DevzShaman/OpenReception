use super::*;
use rust_xlsxwriter::{Color, Format, Workbook};
use std::collections::BTreeSet;
pub fn write(records: &[V], format: &str, k: &str) -> Result<bool> {
    ensure!(matches!(format, "csv" | "xlsx"), "Unsupported format");
    let Some(path) = rfd::FileDialog::new()
        .set_file_name(format!("{k}.{format}"))
        .save_file()
    else {
        return Ok(false);
    };
    ensure!(
        path.extension().is_some_and(|e| e == format),
        "Check file extension"
    );
    generate(records, format, path)?;
    Ok(true)
}
pub fn generate(records: &[V], format: &str, path: PathBuf) -> Result<()> {
    let keys = records
        .iter()
        .flat_map(|r| r["data"].as_object().unwrap().keys())
        .filter(|k| !matches!(k.as_str(), "Attachment" | "Photo"))
        .collect::<BTreeSet<_>>();
    let mut table = vec![vec!["ID".to_string(), "Created".into(), "Operator".into()]];
    table[0].extend(keys.iter().copied().cloned());
    for r in records {
        let mut line = vec![
            r["id"].to_string(),
            text(r, "created").into(),
            text(r, "owner").into(),
        ];
        for key in &keys {
            let v = &r["data"][*key];
            line.push(if v.is_null() {
                String::new()
            } else if let Some(s) = v.as_str() {
                s.into()
            } else {
                v.to_string()
            })
        }
        table.push(line)
    }
    if format == "csv" {
        let mut w = csv::Writer::from_path(path)?;
        for row in table {
            w.write_record(row.iter().map(|s| {
                if s.trim_start().starts_with(['=', '+', '-', '@'])
                    || s.starts_with(['\t', '\r', '\n'])
                {
                    format!("'{s}")
                } else {
                    s.to_owned()
                }
            }))?
        }
        w.flush()?
    } else {
        let mut book = Workbook::new();
        let sheet = book.add_worksheet();
        let fmt = Format::new()
            .set_bold()
            .set_font_color(Color::White)
            .set_background_color(Color::RGB(0x004526));
        let money = Format::new().set_num_format("#,##0.00;[Red](#,##0.00)");
        for (i, row) in table.iter().enumerate() {
            for (j, s) in row.iter().enumerate() {
                if i == 0 {
                    sheet.write_string_with_format(0, j as u16, s, &fmt)?;
                    sheet.set_column_width(j as u16, 23)?;
                } else {
                    let label = table[0][j].as_str();
                    let numeric = matches!(
                        label,
                        "Amount"
                            | "Discount"
                            | "Price"
                            | "Opening"
                            | "Counted"
                            | "Quantity"
                            | "Tax %"
                            | "ID"
                    ) || label.ends_with(" minor")
                        || label == "Balance";
                    if let Some(value) = s
                        .parse::<f64>()
                        .ok()
                        .filter(|n| numeric && n.is_finite() && n.abs() < 1e15)
                    {
                        if matches!(label, "Quantity" | "ID" | "Balance")
                            || label.ends_with(" minor")
                        {
                            sheet.write_number(i as u32, j as u16, value)?;
                        } else {
                            sheet.write_number_with_format(i as u32, j as u16, value, &money)?;
                        }
                    } else {
                        sheet.write_string(i as u32, j as u16, s)?;
                    }
                }
            }
        }
        sheet.set_freeze_panes(1, 0)?;
        sheet.autofilter(0, 0, (table.len() - 1) as u32, (table[0].len() - 1) as u16)?;
        book.save(path)?
    }
    Ok(())
}
