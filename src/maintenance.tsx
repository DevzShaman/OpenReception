import { tr } from "./translations";
import { useState } from "react";
import { useDesk } from "./ui";
import { code } from "./model";
export function Maintenance() {
  const { s, send, busy } = useDesk();
  const [op, select] = useState("anonymize"),
    [query, find] = useState("");
  const options = s.rows
    .filter((r) =>
      op === "purge"
        ? r.deleted
        : op === "correctShift"
          ? r.kind === "Shifts" && r.data.Status === "Ended"
          : ["Contacts", "Enquiries", "Visits", "Calls"].includes(r.kind),
    )
    .filter((r) =>
      (r.data.Name + " " + code(s.cfg, r))
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  if (s.demo)
    return (
      <article>
        {tr("Maintenance is available only on a configured workspace.")}{" "}
      </article>
    );
  return (
    <article>
      <h2>{tr("Record maintenance")}</h2>
      <select
        aria-label="Maintenance action"
        value={op}
        onChange={(e) => select(e.target.value)}
      >
        <option value="anonymize">{tr("Anonymize record")}</option>
        <option value="purge">
          {tr("Permanently delete recycled record")}
        </option>
        <option value="correctShift">{tr("Add shift correction")}</option>
        <option value="reset">{tr("Reset workspace")}</option>
      </select>
      <form
        key={op}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const values = Object.fromEntries(new FormData(form));
          if (
            confirm(
              "Apply this change? This cannot be undone from the recycle bin.",
            ) &&
            (await send(op, { ...values, id: Number(values.id) }))
          )
            form.reset();
        }}
      >
        {op === "reset" ? (
          <article className="warning">
            {tr(
              "Removes records, accounts, settings and live audit history. An encrypted safety copy will remain in the workspace. Backups and exported files are retained.",
            )}{" "}
            <label>
              {tr("Type RESET WORKSPACE")}{" "}
              <input
                required
                pattern="RESET WORKSPACE"
                title="RESET WORKSPACE"
                name="confirmation"
              />
            </label>
          </article>
        ) : (
          <>
            <label>
              {tr("Find by name or ID")}{" "}
              <input value={query} onChange={(e) => find(e.target.value)} />
            </label>
            <label>
              {tr("Record")}{" "}
              <select required name="id">
                <option value="">{tr("Choose one")}</option>
                {options.slice(0, 100).map((r) => (
                  <option key={r.id} value={r.id}>
                    {code(s.cfg, r)} · {r.data.Name} · {r.created}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {op === "correctShift" && (
          <label>
            {tr("Correction")} <input required name="note" />
          </label>
        )}
        {op === "anonymize" && (
          <p>
            {tr(
              "Removes the selected record’s details and attachment. Linked records, exports and backups require separate review.",
            )}{" "}
          </p>
        )}
        <label>
          {tr("Reason for audit log · omit personal information")}{" "}
          <datalist id="reasons">
            {[
              "Duplicate entry",
              "Data correction",
              "Retention period elapsed",
              "Requested by record owner",
            ].map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
          <input
            list="reasons"
            name="reason"
            required
            minLength={3}
            maxLength={200}
          />
        </label>
        <label>
          {tr("Administrator password")}{" "}
          <input name="password" type="password" required autoComplete="off" />
        </label>
        <button disabled={busy} className="primary">
          {tr("Review and confirm")}{" "}
        </button>
      </form>
    </article>
  );
}
