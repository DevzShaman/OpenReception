import { field, issue } from "./validation";
import { tr } from "./translations";
import { useRef, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { Moon, Sun, Languages } from "lucide-react";
import "@fontsource-variable/outfit";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource-variable/source-code-pro";
import "@fontsource-variable/noto-sans-devanagari";
import "./style.css";
import { Context, Login, Setup, type Send } from "./ui";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Lobby } from "./lobby";
import { Preferences } from "./preferences";
import { Desk } from "./desk";
import type { State } from "./model";
import mark from "../mark.png";
import { strings } from "./translations";
const languages = [
  ["en", "English", "English"],
  ["hi", "हिन्दी", "Hindi"],
  ["mr", "मराठी", "Marathi"],
  ["gu", "ગુજરાતી", "Gujarati"],
  ["ta", "தமிழ்", "Tamil"],
  ["es", "Español", "Spanish"],
];
function App() {
  const picker = useRef<HTMLDialogElement>(null),
    [query, search] = useState("");
  function showLanguages() {
    search("");
    picker.current?.showModal();
    picker.current?.querySelector("input")?.focus();
  }
  function changeLanguage(i: number) {
    localStorage.lang = String(i);
    choose(i);
    picker.current?.close();
  }
  const matches = languages.filter((row) =>
    row.join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  const [s, set] = useState<State>(),
    [lang, choose] = useState(Number(localStorage.lang || 0)),
    [theme, toggle] = useState(localStorage.theme || ""),
    [msg, note] = useState(""),
    [busy, wait] = useState(false),
    [restore, review] = useState("");
  useEffect(() => {
    document.documentElement.lang = languages[lang]?.[0] || "en";
  }, [lang]);
  const t = (key: string) => strings[key]?.[lang - 1] || key;
  const send: Send = async (op, body = {}) => {
    wait(true);
    note("");
    try {
      const r = await invoke<
        State & { preview?: string; ok?: boolean; cancel?: boolean }
      >("request", { p: { op, ...body } });
      if (r.preview) {
        review(r.preview);
        return false;
      }
      if (r.backupError)
        note("Automatic backup failed. Check available space.");
      if (op === "backup" && r.ok) note(tr("Backup verified"));
      if (r.cancel) return false;
      if (!r.user && !r.ok) review("");
      if (!r.ok) set(r);
      if (
        !r.ok &&
        !r.user &&
        s?.user &&
        !["lock", "end", "password", "recover", "reset"].includes(op)
      ) {
        note(tr("Session expired. Sign in again."));
        return false;
      }
      if (
        [
          "save",
          "configure",
          "account",
          "export",
          "import",
          "restore",
        ].includes(op)
      )
        note(t("Saved"));
      return true;
    } catch (e) {
      const message = String(e);
      const target =
        op === "login"
          ? "secret"
          : op === "save"
            ? /schedule conflict|holiday|working hours/i.test(message)
              ? "Start"
              : /balance/i.test(message)
                ? "Amount"
                : /Bill not found/i.test(message)
                  ? "Bill ID"
                  : /payment type|cash drawer/i.test(message)
                    ? "Method"
                    : /refund permission/i.test(message)
                      ? "Notes"
                      : ""
            : "";
      if (!target || !issue(field(target), message)) note(t(message));
      return false;
    } finally {
      wait(false);
    }
  };
  useEffect(() => {
    void send("state");
  }, []);
  useEffect(() => {
    if (!s?.user) return;
    let last = 0;
    const activity = async (e: Event) => {
      if (!e.isTrusted || Date.now() - last < 15000) return;
      last = Date.now();
      try {
        const r = await invoke<{ active?: boolean }>("request", {
          p: { op: "activity" },
        });
        if (!r.active) void send("state");
      } catch {
        location.reload();
      }
    };
    const h = setInterval(() => void send("state"), 30000);
    window.addEventListener("keydown", activity);
    window.addEventListener("pointerdown", activity);
    return () => {
      clearInterval(h);
      window.removeEventListener("keydown", activity);
      window.removeEventListener("pointerdown", activity);
    };
  }, [s?.user]);
  useEffect(() => {
    if (msg === t("Saved")) {
      let h = setTimeout(() => note(""), 2500);
      return () => clearTimeout(h);
    }
  }, [msg]);
  return (
    <div className={"app " + theme}>
      <header>
        <img src={s?.cfg?.Logo || mark} />
        <strong>OpenReception</strong>
        <span>
          {s?.cfg?.Organization || s?.org || t("Initial workstation setup")}
        </span>
        {s?.demo && <b className="gold">DEMO</b>}
        <button
          className="push"
          aria-label={t("Search languages")}
          onClick={showLanguages}
        >
          <Languages />
        </button>
        <select
          value={lang}
          onChange={(e) => changeLanguage(+e.target.value)}
          aria-label="Language"
        >
          {languages.map(([code, name], i) => (
            <option key={code} value={i}>
              {name}
            </option>
          ))}
        </select>
        <dialog
          ref={picker}
          className="languagePicker"
          aria-label={t("Choose language")}
        >
          <div className="bar">
            <h2>{t("Choose language")}</h2>
            <button
              className="push"
              aria-label={t("Cancel")}
              onClick={() => picker.current?.close()}
            >
              ×
            </button>
          </div>
          <input
            type="search"
            placeholder={t("Search languages")}
            aria-label={t("Search languages")}
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches.length === 1)
                changeLanguage(languages.indexOf(matches[0]));
            }}
          />
          {!matches.length && <p>{t("No matches")}</p>}
          {matches.map((row) => (
            <button
              key={row[0]}
              className="languageRow"
              aria-pressed={languages[lang] === row}
              onClick={() => changeLanguage(languages.indexOf(row))}
            >
              <strong lang={row[0]}>{row[1]}</strong>
              <span className="push">
                {row[2]} {languages[lang] === row ? "✓" : ""}
              </span>
            </button>
          ))}
        </dialog>
        <button
          aria-label="Theme"
          onClick={() => {
            localStorage.theme = theme ? "" : "dark";
            toggle(localStorage.theme);
          }}
        >
          {theme ? <Sun /> : <Moon />}
        </button>
        <Preferences t={t} />
      </header>
      {(msg || busy) && (
        <button className="toast" role="alert" onClick={() => note("")}>
          {busy ? t("Working…") : msg + " ×"}
        </button>
      )}
      {s?.user && restore && (
        <div className="shade">
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              const secret = new FormData(e.currentTarget).get("password");
              review("");
              void send("recover", { secret });
            }}
          >
            <h2>
              {tr("Replace workspace with")} {restore}?
            </h2>
            <p>
              {tr(
                "The current records will be replaced after a safety backup. Enter your administrator password to confirm.",
              )}{" "}
            </p>
            <input required type="password" name="password" />
            <footer>
              <button type="button" onClick={() => review("")}>
                {tr("Cancel")}{" "}
              </button>
              <button className="primary">{tr("Restore")}</button>
            </footer>
          </form>
        </div>
      )}
      {s && (
        <Context.Provider value={{ s, t, send, busy, showLanguages }}>
          {s.user ? <Desk /> : s.setup ? <Setup /> : <Login />}
        </Context.Provider>
      )}
      <div className="status">
        OpenReception 0.2.3 · {t("Offline")} {s && !s.demo && " · SQLCipher"}
        <span className="push">
          {s?.user
            ? "Ctrl+" +
              (localStorage.shortcut || "k").toUpperCase() +
              " · F1 · 10 min"
            : ""}
        </span>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  getCurrentWindow().label === "lobby" ? <Lobby /> : <App />,
);
