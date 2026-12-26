import { field, issue } from "./validation";
import { recordIssue } from "./validation";
import { tr } from "./translations";
import { invoke } from "@tauri-apps/api/core";
import { ExtraFields } from "./forms";
import { Photo } from "./photo";
import { recurrence } from "./schedule";
import { localDate } from "./model";
import { useState } from "react";
import {
  visitorLabel,
  fields,
  code,
  title,
  schema,
  type Fields,
  type Row,
} from "./model";
import { Inputs, useDesk } from "./ui";
export type Draft = {
  source?: number;
  kind: string;
  id?: number;
  data?: Fields;
};
export function Editor({
  draft,
  close,
  open,
  print,
}: {
  draft: Draft;
  close: () => void;
  open: (d: Draft) => void;
  print: (k: string, r: Row[]) => void;
}) {
  const { s, send, t, busy } = useDesk(),
    c = s.cfg,
    { kind: k, id } = draft;
  const [d, edit] = useState<Fields>({
    Status: schema[k][1].split(",")[0],
    ...(k === "Bills" ? { Discount: "0", Quantity: "1", "Tax %": "0" } : {}),
    ...Object.fromEntries(
      (c.extras?.[k] || [])
        .filter((x) => !x.hidden && !x.when)
        .map((x) => [x.label, x.initial]),
    ),
    ...draft.data,
  });
  const [items, changeItems] = useState(1);
  const [days, repeat] = useState(0),
    [count, times] = useState(2);
  const row = s.rows.find((r) => r.id === id),
    can = (m: string, o: string) => s.admin || s.rights[m]?.includes(o);
  const matches = s.rows.filter(
    (r) =>
      !r.deleted &&
      ((d.Phone && r.data.Phone === d.Phone) ||
        (d.Name && d.Name.toLowerCase() === r.data.Name.toLowerCase())) &&
      r.id !== id,
  );
  const previous = matches.find((r) => r.kind === "Visits");
  const warning = matches.find(
    (r) =>
      r.kind === "Restrictions" &&
      r.data.Status === "Active" &&
      (!r.data.Expiry || r.data.Expiry >= localDate()),
  );
  const link = (m: string) =>
    c.modules[m] && can(m, "view") && can(m, "create");
  const editable =
    k !== "Shifts" &&
    can(k, id ? "edit" : "create") &&
    !(k === "Cash" && id && d.Status !== "Open") &&
    !(id && ["Bills", "Payments"].includes(k));
  const keys =
    k === "Cash"
      ? id
        ? ["Counted", "Assigned", "Notes"]
        : ["Name", "Opening", "Notes"]
      : fields(c, k);
  const required = (c.fields[k] || "")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x.endsWith("*"))
    .map((x) => x.slice(0, -1));
  const optional = keys.filter(
    (x) =>
      [
        "Company",
        "Email",
        "Address",
        "Expected",
        "Vehicle",
        "Notes",
        "Extension",
        "Tags",
        "Facilities",
        "Acknowledgment",
        "Attendees",
        "Storage",
        "Claimant",
        "Reported by",
        "Found by",
        "Handover",
      ].includes(x) &&
      !required.includes(x) &&
      !(k === "Payments" && d.Status === "Refund"),
  );
  const primary = keys.filter((x) => !optional.includes(x));
  return (
    <div className="shade">
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const error = recordIssue(k, d, keys, required, items);
          if (error) {
            issue(field(error[0], e.currentTarget), error[1]);
            return;
          }
          if (
            days &&
            (!Number.isInteger(count) ||
              count < 2 ||
              count > 52 ||
              !(d.Start || d.Due))
          )
            return void issue(
              field(k === "Tasks" ? "Due" : "Start", e.currentTarget),
              "Check date and number of repeats",
            );
          if (
            editable &&
            (days
              ? await send("import", {
                  kind: k,
                  batch: recurrence(d, days, count),
                })
              : await send("save", {
                  kind: k,
                  source: draft.source,
                  id,
                  data: k === "Bills" ? { ...d, Items: items } : d,
                }))
          )
            close();
        }}
      >
        <div className="bar">
          <h2>
            {row ? code(c, row) : t("New")} · {t(title(c, k))}
          </h2>
          <button
            type="button"
            className="push"
            onClick={() => {
              if (!editable || confirm(tr("Close this record without saving?")))
                close();
            }}
          >
            ✕
          </button>
        </div>
        {warning && (
          <article className="warning">
            {tr("Identity match ·")} {warning.data.Reason} · Review with your
            administrator
          </article>
        )}
        {previous && k === "Visits" && !id && (
          <button
            type="button"
            onClick={() =>
              edit({
                ...previous.data,
                Filename: "",
                Status: "Checked in",
                Checkout: "",
                Expected: "",
              })
            }
          >
            {tr("Reuse")} {previous.data.Name} · {previous.created}
          </button>
        )}
        {editable ? (
          <>
            <Inputs
              kind={k}
              keys={primary}
              d={d}
              change={(v) => {
                const service = s.rows.find(
                  (r) =>
                    r.kind === "Services" &&
                    !r.deleted &&
                    r.data.Name === v.Service,
                );
                edit(
                  k === "Bills" && service && d.Service !== v.Service
                    ? {
                        ...v,
                        Price: service.data.Price || "0",
                        "Tax %": service.data["Tax %"] || "0",
                      }
                    : v,
                );
              }}
              labels={{
                Assigned:
                  k === "Bookings"
                    ? "Room"
                    : k === "Visits"
                      ? "Who are they meeting? (optional)"
                      : /^(admin|administrator)$/i.test(c.Host.trim())
                        ? "Assigned"
                        : c.Host,
                Name: k === "Visits" ? visitorLabel(c) + " name" : "Name",
              }}
            />
            {!id &&
              !draft.source &&
              ["Tasks", "Appointments", "Bookings"].includes(k) && (
                <div className="bar">
                  <label>
                    {tr("Repeat")}{" "}
                    <select
                      value={days}
                      onChange={(e) => repeat(+e.target.value)}
                    >
                      <option value="0">{tr("Once")}</option>
                      <option value="1">{tr("Daily")}</option>
                      <option value="7">{tr("Weekly")}</option>
                    </select>
                  </label>
                  {days > 0 && (
                    <label>
                      {tr("Occurrences")}{" "}
                      <input
                        type="number"
                        min={2}
                        max={52}
                        value={count}
                        onChange={(e) => times(+e.target.value)}
                      />
                    </label>
                  )}
                </div>
              )}
            {k === "Bills" && (
              <>
                {Array.from({ length: items - 1 }, (_, i) => (
                  <article key={i}>
                    <h3>
                      {tr("Service")} {i + 2}
                    </h3>
                    <Inputs
                      keys={[
                        "Service",
                        "Quantity",
                        "Price",
                        "Tax %",
                        "Discount",
                      ].map((key) => key + " " + (i + 2))}
                      d={d}
                      kind={k}
                      change={(v) => {
                        const suffix = " " + (i + 2),
                          key = "Service" + suffix;
                        const service = s.rows.find(
                          (r) =>
                            !r.deleted &&
                            r.kind === "Services" &&
                            r.data.Name === v[key],
                        );
                        edit(
                          service && v[key] !== d[key]
                            ? {
                                ...v,
                                ["Price" + suffix]: service.data.Price || "0",
                                ["Tax %" + suffix]:
                                  service.data["Tax %"] || "0",
                              }
                            : v,
                        );
                      }}
                    />
                  </article>
                ))}
                <button
                  type="button"
                  disabled={items >= 30}
                  onClick={() => {
                    const n = items + 1;
                    edit({
                      ...d,
                      ["Discount " + n]: "0",
                      ["Tax % " + n]: "0",
                      ["Quantity " + n]: "1",
                    });
                    changeItems(n);
                  }}
                >
                  {tr("Add service")}{" "}
                </button>
              </>
            )}
            {optional.length > 0 && (
              <details className="moreFields">
                <summary>
                  {tr("More details")} · {optional.map(tr).join(", ")}
                </summary>
                <Inputs kind={k} keys={optional} d={d} change={edit} />
              </details>
            )}
            <ExtraFields extras={c.extras?.[k] || []} data={d} change={edit} />
            <label>
              {t("Status")}
              <select
                disabled={k === "Cash" || k === "Bills"}
                value={k === "Cash" && id ? "Reconciled" : d.Status}
                onChange={(e) => edit({ ...d, Status: e.target.value })}
              >
                {schema[k][1].split(",").map((o) => (
                  <option key={o} value={o}>
                    {t(o)}
                  </option>
                ))}
              </select>
            </label>
            <details className="moreFields">
              <summary>{tr("Files and photos")}</summary>
              {["Visits", "Employees", "Lost and found"].includes(k) && (
                <Photo
                  value={d.Photo}
                  change={(Photo) => edit({ ...d, Photo })}
                />
              )}
              <label>
                {tr("Attachment · up to 3 MB")}{" "}
                <input
                  type="file"
                  onChange={(e) => {
                    let f = e.target.files?.[0];
                    if (!f) return;
                    if (f.size > 3000000)
                      return void issue(
                        e.currentTarget,
                        "Choose a file up to 3 MB.",
                      );
                    const reader = new FileReader();
                    reader.onload = () =>
                      edit({
                        ...d,
                        Attachment: String(reader.result),
                        Filename: f.name,
                      });
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
            </details>
          </>
        ) : (
          Object.entries(d)
            .filter(([x]) => x !== "Attachment" && x !== "Photo")
            .map(([x, v]) => (
              <p key={x}>
                {x} · {v}
              </p>
            ))
        )}
        {id && d.Filename && !d.Attachment && (
          <button
            type="button"
            onClick={async () => {
              try {
                const { payload } = await invoke<{ payload: string }>(
                  "request",
                  { p: { op: "attachment", kind: k, id } },
                );
                if (!payload) return location.reload();
                const a = document.createElement("a");
                a.download = d.Filename;
                a.href = payload;
                a.click();
              } catch (e) {
                alert(String(e));
              }
            }}
          >
            {tr("Download")} {d.Filename}
          </button>
        )}
        {d.Attachment && (
          <a download={d.Filename} href={d.Attachment}>
            {tr("Download")} {d.Filename}
          </a>
        )}
        {row && (
          <article>
            <small>
              {row.owner} · {row.created}
            </small>
            <h2>
              {c.Organization} · {code(c, row)}
            </h2>
            {d.Name} · {d.Assigned} · {d.Status}
          </article>
        )}
        {matches.length > 0 && (
          <details>
            <summary>
              {tr("Related records (")}
              {matches.length})
            </summary>
            {matches.map((r) => (
              <p key={r.id}>
                {r.kind} · {r.created} · {r.data.Status}
              </p>
            ))}
          </details>
        )}
        <footer>
          {s.admin && row && k === "Payments" && !d["Reversal of"] && (
            <button
              type="button"
              onClick={async () => {
                const reason = prompt("Reason for reversing this payment");
                if (reason && (await send("reverse", { kind: k, id, reason })))
                  close();
              }}
            >
              {tr("Reverse payment")}{" "}
            </button>
          )}
          {s.admin && row && k === "Bills" && d.Status === "Due" && (
            <button
              type="button"
              onClick={async () => {
                const reason = prompt("Cancellation reason");
                if (
                  reason &&
                  (await send("cancelBill", { kind: k, id, reason }))
                )
                  close();
              }}
            >
              {tr("Cancel bill")}{" "}
            </button>
          )}
          {row && can(k, "print") && (
            <button type="button" onClick={() => print(k, [row])}>
              {t("Print")}
            </button>
          )}
          {row &&
            ["Appointments", "Visits", "Contacts", "Enquiries"].includes(k) &&
            ["Visits", "Queue", "Appointments"]
              .filter((m) => m !== k && link(m))
              .map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() =>
                    open({
                      kind: m,
                      source: row.id,
                      data: {
                        Name: d.Name,
                        Phone: d.Phone || "",
                        Assigned: d.Assigned || "",
                        Reference: code(c, row),
                      },
                    })
                  }
                >
                  {t(m)}
                </button>
              ))}
          {row && k === "Bills" && link("Payments") && (
            <button
              type="button"
              onClick={() =>
                open({
                  kind: "Payments",
                  data: { Name: d.Name, "Bill ID": String(id) },
                })
              }
            >
              {tr("Record payment")}{" "}
            </button>
          )}
          {row &&
            can(k, "delete") &&
            !["Bills", "Payments", "Shifts", "Cash"].includes(k) && (
              <button
                type="button"
                onClick={async () => {
                  if (
                    confirm(tr("Move record to recycle bin?")) &&
                    (await send("delete", { kind: k, id }))
                  )
                    close();
                }}
              >
                {t("Delete")}
              </button>
            )}
          {editable && (
            <button className="primary push" disabled={busy}>
              {t("Save")}
            </button>
          )}
        </footer>
      </form>
    </div>
  );
}
