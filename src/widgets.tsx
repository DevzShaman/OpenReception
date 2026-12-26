import { tr } from "./translations";
import { useState } from "react";
import { useDesk } from "./ui";
export function Widgets({
  enabled,
  render,
  nav,
}: {
  enabled: string[];
  render: (k: string) => string | number;
  nav: (k: string) => void;
}) {
  const { s, t } = useDesk();
  const key = "layout-" + (s.demo ? "demo" : s.user);
  const all = [
    "Visits",
    "Appointments",
    "Queue",
    "Payments",
    "Tasks",
    "Couriers",
    "Enquiries",
    "Calls",
    "Documents",
  ];
  const [chosen, set] = useState<string[]>(
    () => JSON.parse(localStorage.getItem(key) || "null") || all.slice(0, 8),
  );
  const [editing, toggle] = useState(false);
  function update(next: string[]) {
    set(next);
    localStorage.setItem(key, JSON.stringify(next));
  }
  return (
    <>
      <button className="push" onClick={() => toggle(!editing)}>
        {editing ? tr("Done") : tr("Customize widgets")}
      </button>
      {editing && (
        <div className="bar">
          {all
            .filter((x) => enabled.includes(x))
            .map((m) => (
              <label key={m}>
                <input
                  type="checkbox"
                  checked={chosen.includes(m)}
                  onChange={(e) =>
                    update(
                      e.target.checked
                        ? [...chosen, m]
                        : chosen.filter((x) => x !== m),
                    )
                  }
                />
                {t(m)}
              </label>
            ))}
          <button onClick={() => update(all.slice(0, 8))}>{tr("Reset")}</button>
        </div>
      )}
      <div className="metrics">
        {chosen
          .filter((m) => enabled.includes(m))
          .map((m) => (
            <button
              key={m}
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", m)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const source = e.dataTransfer.getData("text/plain");
                if (chosen.includes(source)) {
                  const next = chosen.filter((x) => x !== source);
                  next.splice(chosen.indexOf(m), 0, source);
                  update(next);
                }
              }}
              onClick={() => nav(m)}
            >
              <small>
                {t(
                  m === "Visits"
                    ? "Checked in"
                    : m === "Payments"
                      ? "Collected today"
                      : m === "Appointments"
                        ? "Appointments today"
                        : m,
                )}
              </small>
              <strong>{render(m)}</strong>
            </button>
          ))}
      </div>
    </>
  );
}
