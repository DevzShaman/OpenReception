import { tr } from "./translations";
import { useState } from "react";
import Papa from "papaparse";
import { fields, schema, type Fields, type Row } from "./model";
import { useDesk } from "./ui";
export function Importer({
  kind,
  existing,
}: {
  kind: string;
  existing: Row[];
}) {
  const { s, send, busy } = useDesk();
  const [rows, load] = useState<string[][]>([]),
    [map, assign] = useState<Fields>({}),
    [skip, toggle] = useState(true),
    [error, note] = useState("");
  const keys = [
    ...new Set([
      ...fields(s.cfg, kind),
      ...(s.cfg.extras?.[kind] || [])
        .filter((x) => !x.hidden)
        .map((x) => x.label),
      "Status",
    ]),
  ];
  const statuses = schema[kind][1].split(",");
  const identity = (d: Fields) =>
    [d.Name, d.Phone, d.Start, d.Tracking, d.Reference]
      .map((v) => (v || "").trim().toLowerCase())
      .join("|");
  const seen = new Set(existing.map((r) => identity(r.data)));
  let dup = 0;
  const issues: string[] = [];
  const batch = rows
    .slice(1)
    .map((line, i) => {
      const data: Fields = Object.fromEntries(
        keys.map((x) => [x, line[Number(map[x] ?? -1)]?.trim() || ""]),
      );
      if (!data.Status) data.Status = statuses[0];
      if (!data.Name || !statuses.includes(data.Status))
        issues.push("Row " + (i + 2) + " needs a name and valid status.");
      return data;
    })
    .filter((d) => {
      const key = identity(d);
      if (seen.has(key)) {
        dup++;
        return !skip;
      }
      seen.add(key);
      return true;
    });
  return (
    <details>
      <summary>{tr("Import CSV")}</summary>
      <a
        download={kind + ".csv"}
        href={
          "data:text/csv;charset=utf-8," +
          encodeURIComponent(Papa.unparse([keys], { escapeFormulae: true }))
        }
      >
        {tr("Download template")}{" "}
      </a>
      <input
        type="file"
        accept=".csv"
        onChange={(e) => {
          const f = e.target.files?.[0];
          load([]);
          note("");
          if (!f) return;
          if (f.size > 5000000) return note("Choose a file under 5 MB");
          Papa.parse<string[]>(f, {
            skipEmptyLines: "greedy",
            complete: (r) => {
              if (
                r.errors.length ||
                r.data.length < 2 ||
                r.data.length > 5001 ||
                r.data.some((row) => row.length !== r.data[0].length)
              )
                return note("Check CSV columns and include 1–5,000 data rows.");
              assign(
                Object.fromEntries(
                  keys.map((k) => [
                    k,
                    String(
                      r.data[0].findIndex(
                        (h) => h.trim().toLowerCase() === k.toLowerCase(),
                      ),
                    ),
                  ]),
                ),
              );
              load(r.data);
            },
            error: (e) => note(e.message),
          });
        }}
      />
      {error && <p role="alert">{error}</p>}
      {!!rows.length && (
        <>
          <div className="grid">
            {keys.map((k) => (
              <label key={k}>
                {k}
                <select
                  value={map[k]}
                  onChange={(e) => assign({ ...map, [k]: e.target.value })}
                >
                  <option value="-1">{tr("Ignore")}</option>
                  {rows[0].map((v, i) => (
                    <option value={i} key={i}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label>
            <input
              type="checkbox"
              checked={skip}
              onChange={(e) => toggle(e.target.checked)}
            />
            {tr("Skip")} {dup} possible duplicates by name, phone, start time,
            tracking and reference
          </label>
          <p>
            {batch.length} selected · {issues.length} errors · preview of first
            five rows
          </p>
          {issues.slice(0, 5).map((v) => (
            <p key={v}>{v}</p>
          ))}
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {keys.map((k) => (
                    <th key={k}>{tr(k)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {batch.slice(0, 5).map((d, i) => (
                  <tr key={i}>
                    {keys.map((k) => (
                      <td key={k}>{d[k]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            disabled={!batch.length || !!issues.length || busy}
            onClick={async () => {
              if (await send("import", { kind, batch })) {
                load([]);
                note("Imported " + batch.length + " records");
              }
            }}
          >
            {tr("Import selected rows")}{" "}
          </button>
        </>
      )}
    </details>
  );
}

export function Breakdown({ kind, rows }: { kind: string; rows: Row[] }) {
  const [group, set] = useState("Status");
  const keys = [
    "Status",
    "Operator",
    "Day",
    "Assigned",
    "Department",
    "Category",
    "Method",
    "Priority",
    "Direction",
  ];
  const grouped = new Map<string, Row[]>();
  for (const r of rows) {
    const key =
      group === "Operator"
        ? r.owner
        : group === "Day"
          ? (r.data.Start || r.created).slice(0, 10)
          : r.data[group] || "—";
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(r);
  }
  const financial = kind === "Payments" || kind === "Bills";
  const total = (items: Row[], field: string) =>
    items
      .filter((r) => r.data.Status !== "Cancelled")
      .reduce(
        (a, r) =>
          a +
          BigInt(
            r.data[field] ??
              (field === "Balance" ? r.data["Total minor"] : 0) ??
              0,
          ),
        0n,
      );
  const display = (v: bigint) =>
    (v < 0n ? "-" : "") +
    String((v < 0n ? -v : v) / 100n) +
    "." +
    String((v < 0n ? -v : v) % 100n).padStart(2, "0");
  return (
    <article>
      <label>
        {tr("Group by")}{" "}
        <select value={group} onChange={(e) => set(e.target.value)}>
          {keys.map((x) => (
            <option key={x} value={x}>
              {tr(x)}
            </option>
          ))}
        </select>
      </label>
      <table>
        <thead>
          <tr>
            <th>{tr(group)}</th>
            <th>{tr("Count")}</th>
            {financial && (
              <th>{kind === "Bills" ? tr("Billed") : tr("Net payments")}</th>
            )}
            {kind === "Bills" && <th>{tr("Outstanding")}</th>}
          </tr>
        </thead>
        <tbody>
          {[...grouped].map(([g, items]) => (
            <tr key={g}>
              <td>{g}</td>
              <td>{items.length}</td>
              {financial && (
                <td>
                  {display(
                    total(
                      items,
                      kind === "Payments" ? "Signed minor" : "Total minor",
                    ),
                  )}
                </td>
              )}
              {kind === "Bills" && <td>{display(total(items, "Balance"))}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
