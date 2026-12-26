import { useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
export function Preferences({ t }: { t: (key: string) => string }) {
  const [shown, show] = useState(false);
  const [scale, size] = useState(Number(localStorage.scale) || 100);
  const [contrast, high] = useState(localStorage.contrast === "1");
  const [dense, density] = useState(localStorage.dense === "1");
  const [shortcut, binding] = useState(localStorage.shortcut || "k");
  const [alerts, notify] = useState(localStorage.mute !== "1");
  useEffect(() => {
    const style = document.documentElement;
    style.style.setProperty("--zoom", String(scale / 100));
    style.classList.toggle("contrast", contrast);
    style.classList.toggle("dense", dense);
    Object.assign(localStorage, {
      scale,
      contrast: +contrast,
      dense: +dense,
      shortcut,
      mute: +!alerts,
    });
  }, [contrast, dense, shortcut, scale, alerts]);
  return (
    <>
      <button
        aria-label={t("Preferences")}
        title={t("Preferences")}
        onClick={() => show(!shown)}
      >
        <SlidersHorizontal />
      </button>
      {shown && (
        <div className="settings-pop">
          <div className="bar">
            <h2>{t("Preferences")}</h2>
            <button className="push" onClick={() => show(false)}>
              ×
            </button>
          </div>
          <label>
            {t("Scale")}
            <select value={scale} onChange={(e) => size(+e.target.value)}>
              {[85, 90, 100, 110, 125, 140].map((n) => (
                <option key={n} value={n}>
                  {n}%
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={contrast}
              onChange={(e) => high(e.target.checked)}
            />
            {t("High contrast")}
          </label>
          <label>
            <input
              type="checkbox"
              checked={dense}
              onChange={(e) => density(e.target.checked)}
            />
            {t("Compact tables")}
          </label>
          <label>
            <input
              type="checkbox"
              checked={alerts}
              onChange={(e) => notify(e.target.checked)}
            />
            {t("Taskbar reminders")}
          </label>
          <label>
            {t("Search shortcut")}
            <select value={shortcut} onChange={(e) => binding(e.target.value)}>
              {["k", "j", "/"].map((x) => (
                <option key={x} value={x}>
                  Ctrl+{x.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <details>
            <summary>{t("Help")}</summary>
            <p>
              {t(
                "Use F1 for the dashboard. Select a name to view a record. Lock the desk before leaving.",
              )}
            </p>
            <p>{t("Reminders need the desk running and unlocked.")}</p>
          </details>
          <small>OpenReception 0.2.2 · Windows x64</small>
        </div>
      )}
    </>
  );
}
