import { useDesk } from "./ui";
import { tr } from "./translations";
import { useState } from "react";
import { localDate, type Row } from "./model";
import type { Draft } from "./editor";
const iso = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function Calendar({
  rows,
  kind,
  open,
  create,
}: {
  rows: Row[];
  kind: string;
  open: (v: Draft) => void;
  create: boolean;
}) {
  const [view, set] = useState("Agenda"),
    [anchor, move] = useState(localDate());
  const { s } = useDesk();
  const first =
    s.cfg.weekStart === "Monday" ? 1 : s.cfg.weekStart === "Saturday" ? 6 : 0;
  const base = new Date(anchor + "T12:00");
  if (view === "Month") base.setDate(1);
  if (view === "Week" || view === "Month")
    base.setDate(base.getDate() - ((base.getDay() + 7 - first) % 7));
  function step(n: number) {
    let d = new Date(anchor + "T12:00");
    if (view === "Month") {
      d.setDate(1);
      d.setMonth(d.getMonth() + n);
    } else d.setDate(d.getDate() + n * (view === "Week" ? 7 : 1));
    move(iso(d));
  }
  return (
    <>
      <div className="bar">
        {["Agenda", "Day", "Week", "Month"].map((v) => (
          <button
            className={view === v ? "selected" : ""}
            key={v}
            onClick={() => set(v)}
          >
            {tr(v)}
          </button>
        ))}
        {view !== "Agenda" && (
          <>
            <button onClick={() => step(-1)}>‹</button>
            <label>
              <input
                type="date"
                value={anchor}
                onChange={(e) => move(e.target.value || localDate())}
              />
            </label>
            <button onClick={() => step(1)}>›</button>
          </>
        )}
      </div>
      {view !== "Agenda" && (
        <div className={"calendar " + view}>
          {Array.from(
            { length: view === "Month" ? 42 : view === "Week" ? 7 : 1 },
            (_, i) => {
              const d = new Date(base);
              d.setDate(d.getDate() + i);
              const day = iso(d);
              return (
                <div key={day} className={day === localDate() ? "today" : ""}>
                  <button
                    disabled={!create}
                    onClick={() =>
                      open({
                        kind,
                        data: { Start: day + "T09:00", End: day + "T09:30" },
                      })
                    }
                  >
                    {d.toLocaleDateString(undefined, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </button>
                  {rows
                    .filter(
                      (r) =>
                        r.data.Start?.startsWith(day) &&
                        r.data.Status !== "Cancelled",
                    )
                    .sort((a, b) => a.data.Start.localeCompare(b.data.Start))
                    .map((r) => (
                      <button
                        key={r.id}
                        onClick={() => open({ kind, id: r.id, data: r.data })}
                      >
                        {r.data.Start.slice(11)} {r.data.Name} ·{" "}
                        {r.data.Assigned}
                      </button>
                    ))}
                </div>
              );
            },
          )}
        </div>
      )}
    </>
  );
}
export function recurrence(
  data: Record<string, string>,
  days: number,
  count: number,
) {
  return Array.from({ length: count }, (_, i) => {
    const item = { ...data };
    for (const k of ["Due", "Start", "End"]) {
      if (!data[k]) continue;
      const d = new Date(data[k]);
      d.setDate(d.getDate() + i * days);
      item[k] = iso(d) + data[k].slice(10);
    }
    return item;
  });
}
