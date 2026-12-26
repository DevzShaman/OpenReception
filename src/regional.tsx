import type { Config } from "./model";
import { tr } from "./translations";
const settings = {
  datePattern: ["YYYY-MM-DD", "DD/MM/YYYY", "MM/DD/YYYY"],
  clock: ["24h", "12h"],
  weekStart: ["Sunday", "Monday", "Saturday"],
  grouping: ["en-IN", "en-US", "de-DE", "fr-FR"],
  zone: [
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...Intl.supportedValuesOf("timeZone"),
    "UTC",
  ],
};
export function Regional({ c, set }: { c: Config; set: (c: Config) => void }) {
  return (
    <details>
      <summary>{tr("Regional formats")}</summary>
      <div className="grid">
        {(Object.keys(settings) as (keyof typeof settings)[]).map((k, i) => (
          <label key={k}>
            {tr(
              [
                "Date format",
                "Time format",
                "First day of week",
                "Number format",
                "Display timezone",
              ][i],
            )}
            <select
              value={c[k] || settings[k][0]}
              onChange={(e) => set({ ...c, [k]: e.target.value })}
            >
              {[...new Set(settings[k])].map((v) => (
                <option key={v} value={v}>
                  {tr(v)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p>
        {tr(
          "Enter appointments and filters in Windows local time. The register converts timestamps for display.",
        )}
      </p>
    </details>
  );
}
export function stamp(raw: string, c: Config) {
  const date = new Date(raw.replace(" ", "T"));
  if (!Number.isFinite(date.getTime())) return raw;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: c.zone || undefined,
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const day = (c.datePattern || "YYYY-MM-DD")
    .replace("YYYY", parts.year)
    .replace("MM", parts.month)
    .replace("DD", parts.day);
  const h = Number(parts.hour);
  return (
    day +
    " " +
    (c.clock === "12h"
      ? (h % 12 || 12) + ":" + parts.minute + (h < 12 ? " AM" : " PM")
      : parts.hour + ":" + parts.minute)
  );
}
export function money(minor: bigint, c: Config) {
  const n = minor < 0n ? -minor : minor;
  const fmt = new Intl.NumberFormat(c.grouping || "en-IN");
  const separator =
    fmt.formatToParts(1.1).find((x) => x.type === "decimal")?.value || ".";
  return (
    (minor < 0n ? "-" : "") +
    fmt.format(n / 100n) +
    separator +
    String(n % 100n).padStart(2, "0") +
    " " +
    c.Currency
  );
}
