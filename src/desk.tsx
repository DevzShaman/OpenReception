import { stamp, money } from "./regional";
import { tr } from "./translations";
import { Widgets } from "./widgets";
import { Calendar } from "./schedule";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Ticket,
  Phone,
  Package,
  FileText,
  BookUser,
  MessageCircle,
  Contact,
  Building,
  DoorOpen,
  CalendarCheck,
  ClipboardList,
  Notebook,
  Search,
  Shield,
  Tags,
  Receipt,
  Wallet,
  Banknote,
  Clock,
  Settings,
  Trash2,
  History,
  Lock,
  Plus,
  BarChart3,
} from "lucide-react";
import {
  visitorLabel,
  schema,
  title,
  fields,
  modules,
  code,
  localDate,
  type Row,
  type Fields,
} from "./model";
import { useDesk } from "./ui";
import { Admin } from "./admin";
import { Editor, type Draft } from "./editor";
import { Importer, Breakdown } from "./importer";
import { invoke } from "@tauri-apps/api/core";
const icons = [
  Users,
  CalendarDays,
  Ticket,
  Phone,
  Package,
  FileText,
  BookUser,
  MessageCircle,
  Contact,
  Building,
  DoorOpen,
  CalendarCheck,
  ClipboardList,
  Notebook,
  Search,
  Shield,
  Tags,
  Receipt,
  Wallet,
  Banknote,
  Clock,
];
const done = [
  "Checked out",
  "Completed",
  "Cancelled",
  "Collected",
  "Closed",
  "Removed",
  "Paid",
  "Archived",
  "Delivered",
  "Claimed",
  "Ended",
];
export function Desk() {
  const { s, t, send, busy } = useDesk(),
    c = s.cfg;
  const [page, go] = useState("Overview"),
    [query, find] = useState(""),
    [status, filter] = useState(""),
    [start, from] = useState(""),
    [end, to] = useState(""),
    [offset, skip] = useState(0),
    [draft, open] = useState<Draft>(),
    [sort, order] = useState(""),
    [report, choose] = useState(""),
    [paper, show] = useState<Row[]>([]);
  const search = useRef<HTMLInputElement>(null);
  const [checked, mark] = useState<number[]>([]);
  function nav(k: string) {
    mark([]);
    go(k);
    find("");
    filter("");
    from("");
    to("");
    skip(0);
    order("");
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey && e.key.toLowerCase() === (localStorage.shortcut || "k")) {
        e.preventDefault();
        nav("Overview");
        search.current?.focus();
      }
      if (e.key === "F1") nav("Overview");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const can = (k: string, o: string) =>
    k === "Shifts"
      ? ["view", "print", "export"].includes(o) && (s.admin || o === "view")
      : s.admin || s.rights[k]?.includes(o);
  const enabled = [
    ...modules.filter((k) => c.modules[k] && can(k, "view")),
    "Shifts",
  ];
  const k =
    page === "Reports"
      ? enabled.includes(report)
        ? report
        : enabled[0]
      : page;
  const paused = s.rows.some(
    (r) =>
      r.kind === "Shifts" && r.owner === s.user && r.data.Status === "Break",
  );
  const records = s.rows.filter((r) => !r.deleted);
  const reg = (m: string) => records.filter((r) => r.kind === m);
  const active = (m: string) =>
    reg(m).filter((r) => !done.includes(r.data.Status));
  const date = (r: Row) => (r.data.Start || r.created).slice(0, 10);
  const [queueDesk, selectDesk] = useState("");
  const queue = active("Queue")
    .filter(
      (r) =>
        r.data.Status === "Waiting" &&
        (!queueDesk || r.data.Assigned === queueDesk),
    )
    .reverse()
    .sort(
      (a, b) =>
        Number(b.data.Priority === "High") - Number(a.data.Priority === "High"),
    );
  const due = records.filter(
    (r) =>
      r.data.Due &&
      !done.includes(r.data.Status) &&
      +new Date(r.data.Due) <= Date.now(),
  );
  const alerted = useRef(new Set<string>());
  useEffect(() => {
    const upcoming = due.map((r) => r.id + "-" + r.data.Due);
    if (
      localStorage.mute !== "1" &&
      upcoming.some((key) => !alerted.current.has(key))
    )
      void invoke("remind").catch(() => {});
    alerted.current = new Set(upcoming);
  }, [due]);
  const today = localDate();

  const sum = (list: Row[], key: string) =>
    money(
      list.reduce((n, r) => n + BigInt(r.data[key] || 0), 0n),
      c,
    );
  const label = (m: string) => t(title(c, m));
  const source =
    page === "Audit"
      ? s.audit
      : page === "Recycle bin"
        ? s.rows.filter((r) => r.deleted)
        : query && page === "Overview"
          ? records
          : reg(k);
  const list = source.filter(
    (r) =>
      (!start || date(r) >= start) &&
      (!end || date(r) <= end) &&
      (!status || r.data.Status === status) &&
      (!query ||
        [
          code(c, r),
          r.owner,
          r.created,
          ...Object.entries(r.data)
            .filter(([x]) => x !== "Attachment" && x !== "Photo")
            .map(([, v]) => v),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  if (sort)
    list.sort((a, b) =>
      String(
        sort === "ID"
          ? String(a.id).padStart(15, "0")
          : a.data[sort] || a.created,
      ).localeCompare(
        String(
          sort === "ID"
            ? String(b.id).padStart(15, "0")
            : b.data[sort] || b.created,
        ),
      ),
    );
  async function readyToPrint() {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    await document.fonts.ready;
    await Promise.all(
      Array.from(
        document.querySelectorAll<HTMLImageElement>(".paper img"),
        (img) => img.decode(),
      ),
    );
  }
  async function pdf() {
    if (
      !confirm("Save an unencrypted PDF under Reports in the workspace folder?")
    )
      return;
    show(list);
    try {
      await readyToPrint();
      const path = await invoke<string>("render_pdf", {
        kind: k,
        ids: list.map((r) => r.id),
      });
      alert("Saved " + path);
    } catch (e) {
      alert(String(e));
    } finally {
      show([]);
    }
  }
  async function print(m: string, rows: Row[]) {
    try {
      const res = await invoke<{ ok: boolean }>("request", {
        p: { op: "print", kind: m, ids: rows.map((r) => r.id) },
      });
      if (!res.ok) return location.reload();
      show(rows);
      try {
        await readyToPrint();
        window.print();
      } finally {
        show([]);
      }
    } catch (e) {
      alert(e);
    }
  }
  function save(r: Row, Status: string) {
    void send("save", { kind: r.kind, id: r.id, data: { ...r.data, Status } });
  }
  function table(rows: Row[]) {
    return (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["ID", "Name", "Assigned", "Time", "Status"].map((x) => (
                <th key={x}>
                  <button onClick={() => order(sort === x ? "" : x)}>
                    {t(x)} {sort === x ? "↑" : ""}
                  </button>
                </th>
              ))}
              <th>{t("Action")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const d = r.data,
                m = r.kind || "Audit",
                action: Fields = {
                  Visits: "Checked out",
                  Tasks: "Completed",
                  Queue: d.Status === "Called" ? "Completed" : "Called",
                  Couriers: "Collected",
                  Documents: "Delivered",
                  Calls: "Completed",
                  Appointments: "Completed",
                };
              return (
                <tr key={r.id}>
                  <td>
                    {page === "Visits" &&
                      can(m, "edit") &&
                      d.Status === "Checked in" && (
                        <input
                          type="checkbox"
                          aria-label={"Select " + r.id}
                          checked={checked.includes(r.id)}
                          onChange={(e) =>
                            mark(
                              e.target.checked
                                ? [...checked, r.id]
                                : checked.filter((x) => x !== r.id),
                            )
                          }
                        />
                      )}
                    <code>{code(c, { ...r, kind: m })}</code>
                  </td>
                  <td>
                    {m === "Audit" ? (
                      d.Name
                    ) : (
                      <button
                        className="link"
                        onClick={() => open({ kind: m, id: r.id, data: d })}
                      >
                        {d.Name}
                      </button>
                    )}
                    <small>
                      {d.Phone ||
                        d.Category ||
                        d.Method ||
                        d.Tracking ||
                        d.Department}
                    </small>
                  </td>
                  <td>{d.Assigned || d.Recipient || r.owner}</td>
                  <td>{stamp(d.Start || d.Due || r.created, c)}</td>
                  <td>
                    {d.Status && (
                      <span
                        className={d.Status === "Waiting" ? "gold" : "pill"}
                      >
                        {t(d.Status)}
                      </span>
                    )}
                    {m === "Bills" && <small>{sum([r], "Total minor")}</small>}
                    {m === "Payments" && sum([r], "Signed minor")}
                  </td>
                  <td>
                    {r.deleted ? (
                      <button
                        onClick={() => send("restore", { kind: m, id: r.id })}
                      >
                        {t("Restore")}
                      </button>
                    ) : m === "Audit" ? (
                      d.Record
                    ) : action[m] &&
                      can(m, "edit") &&
                      !done.includes(d.Status) ? (
                      <button
                        disabled={busy}
                        onClick={() => save(r, action[m])}
                      >
                        {t(action[m])}
                      </button>
                    ) : (
                      r.updated?.slice(11, 16)
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p>{t("No records found")}</p>}
      </div>
    );
  }
  const quick = (m: string) =>
    enabled.includes(m) &&
    can(m, "create") && (
      <button className="primary" onClick={() => open({ kind: m })}>
        <Plus />
        {m === "Visits"
          ? t("Check in") + " " + t(visitorLabel(c))
          : t("Issue token")}
      </button>
    );
  return (
    <>
      <div className="workspace">
        <nav>
          {[
            ["Overview", LayoutDashboard],
            ["Reports", BarChart3],
            ["Recycle bin", Trash2],
            ...(s.admin
              ? [
                  ["Audit", History],
                  ["Administration", Settings],
                ]
              : []),
          ].map(([x, I]) => (
            <button
              key={String(x)}
              title={t(String(x))}
              className={page === x ? "primary" : ""}
              onClick={() => nav(String(x))}
            >
              <I />
            </button>
          ))}
          <button
            className="bottom"
            title={t("Lock")}
            onClick={() => send("lock")}
          >
            <Lock />
          </button>
        </nav>
        <aside>
          <article>
            <small>{t("Industry")}</small>
            <strong>{t(c.Industry)}</strong>
          </article>
          <button
            className={page === "Overview" ? "selected" : ""}
            onClick={() => nav("Overview")}
          >
            {t("Overview")}
            <small>F1</small>
          </button>
          <div className="registers">
            {enabled.map((m) => {
              const I = icons[Object.keys(schema).indexOf(m)];
              return (
                <button
                  key={m}
                  className={page === m ? "selected" : ""}
                  onClick={() => nav(m)}
                >
                  <I />
                  {label(m)}
                  <small>{reg(m).length}</small>
                </button>
              );
            })}
          </div>
          <article>
            <small>{s.demo ? "DEMO" : t("Active shift")}</small>
            <strong>{s.name}</strong>
            {!s.demo && (
              <button onClick={() => send(paused ? "resume" : "pause")}>
                {t(paused ? "Resume shift" : "Start break")}
              </button>
            )}
            <button
              onClick={() => {
                let note = s.demo ? "" : prompt(tr("Shift handover notes"));
                if (note !== null) void send(s.demo ? "lock" : "end", { note });
              }}
            >
              {t(s.demo ? "Exit demo" : "End shift")}
            </button>
          </article>
        </aside>
        <section>
          <div className="command bar">
            <Search />
            <input
              ref={search}
              value={query}
              placeholder={
                t("Search") +
                "   ·   Ctrl+" +
                (localStorage.shortcut || "k").toUpperCase()
              }
              onChange={(e) => {
                if (page === "Administration") nav("Overview");
                find(e.target.value);
                skip(0);
              }}
            />
            {due.length > 0 && (
              <button onClick={() => nav("Overview")} className="gold">
                {t("Overdue")} · {due.length}
              </button>
            )}
            {quick("Visits")}
            {quick("Queue")}
            <button onClick={() => send("lock")}>
              <Lock />
              {t("Lock")}
            </button>
          </div>
          <main>
            {page === "Administration" ? (
              <Admin />
            ) : page === "Overview" && !query ? (
              <>
                <div className="bar">
                  <h1>{t("Reception overview")}</h1>
                  <span className="push">
                    {stamp(new Date().toISOString(), c)} ·{" "}
                    {c.zone || Intl.DateTimeFormat().resolvedOptions().timeZone}{" "}
                    · {c.Desk}
                  </span>
                </div>
                <Widgets
                  enabled={enabled}
                  nav={nav}
                  render={(m) =>
                    m === "Payments"
                      ? sum(
                          reg(m).filter((r) => date(r) === today),
                          "Signed minor",
                        )
                      : active(m).filter(
                          (r) => m !== "Appointments" || date(r) === today,
                        ).length
                  }
                />
                {due.length > 0 && (
                  <article className="warning">
                    <h3>
                      {t("Overdue")} · {due.length}
                    </h3>
                    {table(due.slice(0, 4))}
                  </article>
                )}
                {enabled.includes("Queue") && (
                  <article>
                    <div className="bar">
                      <h2>{t("Live queue")}</h2>
                      <small>
                        {(() => {
                          const durations = reg("Queue")
                            .filter(
                              (r) =>
                                r.data.Status === "Completed" &&
                                r.data["Called at"] &&
                                (!queueDesk || r.data.Assigned === queueDesk),
                            )
                            .map(
                              (r) =>
                                Date.parse(r.updated.replace(" ", "T")) / 1000 -
                                Number(r.data["Called at"]),
                            )
                            .filter((n) => n >= 0 && n < 43200)
                            .slice(0, 30);
                          return durations.length
                            ? "Estimated wait " +
                                Math.ceil(
                                  (queue.length *
                                    durations.reduce((a, b) => a + b, 0)) /
                                    durations.length /
                                    60,
                                ) +
                                " min"
                            : "";
                        })()}
                      </small>
                      <select
                        aria-label="Queue"
                        value={queueDesk}
                        onChange={(e) => selectDesk(e.target.value)}
                      >
                        <option value="">{tr("All counters")}</option>
                        {[
                          ...new Set(
                            reg("Queue")
                              .map((r) => r.data.Assigned)
                              .filter(Boolean),
                          ),
                        ].map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                      {can("Queue", "edit") && (
                        <button
                          className="primary push"
                          disabled={!queue.length || busy}
                          onClick={() => save(queue[0], "Called")}
                        >
                          {t("Call next")}
                        </button>
                      )}
                      <button
                        onClick={() =>
                          invoke("lobby", { action: "open" }).catch((e) =>
                            alert(String(e)),
                          )
                        }
                      >
                        {t("Lobby display")}
                      </button>
                    </div>
                    {table(
                      [
                        ...reg("Queue").filter(
                          (r) => r.data.Status === "Called",
                        ),
                        ...queue,
                      ].slice(0, 4),
                    )}
                  </article>
                )}
                {enabled.includes("Appointments") && (
                  <article>
                    <h2>{t("Upcoming appointments")}</h2>
                    {table(
                      active("Appointments")
                        .filter((r) => date(r) >= today)
                        .sort((a, b) =>
                          a.data.Start.localeCompare(b.data.Start),
                        )
                        .slice(0, 5),
                    )}
                  </article>
                )}
                <article>
                  <h2>{t("Recent activity")}</h2>
                  {table(records.slice(0, 6))}
                </article>
              </>
            ) : (
              <>
                <div className="bar">
                  <h1>{page === "Overview" ? t("Search") : label(page)}</h1>
                  {page === "Reports" && (
                    <select
                      value={k}
                      onChange={(e) => {
                        choose(e.target.value);
                        nav("Reports");
                      }}
                    >
                      {enabled.map((m) => (
                        <option key={m} value={m}>
                          {label(m)}
                        </option>
                      ))}
                    </select>
                  )}
                  {enabled.includes(k) && can(k, "create") && (
                    <button
                      className="primary push"
                      onClick={() => open({ kind: k })}
                    >
                      <Plus />
                      {t("New")}
                    </button>
                  )}
                </div>
                <article>
                  <div className="bar">
                    <label>
                      {t("From")}
                      <input
                        type="date"
                        value={start}
                        onChange={(e) => {
                          from(e.target.value);
                          skip(0);
                        }}
                      />
                    </label>
                    <label>
                      {t("To")}
                      <input
                        type="date"
                        value={end}
                        onChange={(e) => {
                          to(e.target.value);
                          skip(0);
                        }}
                      />
                    </label>
                    <label>
                      {t("Status")}
                      <select
                        value={status}
                        onChange={(e) => {
                          filter(e.target.value);
                          skip(0);
                        }}
                      >
                        <option value="">{t("All")}</option>
                        {[
                          ...new Set(
                            source.map((r) => r.data.Status).filter(Boolean),
                          ),
                        ].map((x) => (
                          <option key={x} value={x}>
                            {tr(x)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {enabled.includes(k) && (
                      <>
                        {can(k, "export") &&
                          ["csv", "xlsx"].map((format) => (
                            <button
                              key={format}
                              disabled={!list.length || busy}
                              onClick={() =>
                                send("export", {
                                  format,
                                  kind: k,
                                  ids: list.map((r) => r.id),
                                })
                              }
                            >
                              {format.toUpperCase()}
                            </button>
                          ))}
                        {can(k, "export") && (
                          <button disabled={!list.length} onClick={pdf}>
                            PDF
                          </button>
                        )}
                        {can(k, "print") && (
                          <button
                            disabled={!list.length}
                            onClick={() => print(k, list)}
                          >
                            {t("Print")}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  {enabled.includes(k) &&
                    can(k, "create") &&
                    !["Bills", "Payments", "Cash"].includes(k) && (
                      <Importer key={k} kind={k} existing={reg(k)} />
                    )}
                  {["Bookings", "Appointments"].includes(k) && (
                    <Calendar
                      key={k}
                      kind={k}
                      rows={list}
                      open={open}
                      create={!!can(k, "create")}
                    />
                  )}
                  {page === "Visits" && checked.length > 0 && (
                    <button
                      disabled={busy}
                      onClick={async () => {
                        if (
                          confirm(
                            "Check out " +
                              checked.length +
                              " selected visitors?",
                          ) &&
                          (await send("checkout", { kind: k, ids: checked }))
                        )
                          mark([]);
                      }}
                    >
                      {tr("Check out selected (")}
                      {checked.length})
                    </button>
                  )}
                  {page === "Reports" && <Breakdown kind={k} rows={list} />}
                  {table(list.slice(offset, offset + 30))}
                  <footer>
                    {list.length} {t("records")}{" "}
                    {k === "Bills"
                      ? sum(
                          list.filter((r) => r.data.Status !== "Cancelled"),
                          "Total minor",
                        )
                      : k === "Payments"
                        ? sum(list, "Signed minor")
                        : ""}
                    <button
                      className="push"
                      disabled={!offset}
                      onClick={() => skip(offset - 30)}
                    >
                      ‹
                    </button>
                    {1 + offset / 30}
                    <button
                      disabled={offset + 30 >= list.length}
                      onClick={() => skip(offset + 30)}
                    >
                      ›
                    </button>
                  </footer>
                </article>
              </>
            )}
          </main>
        </section>
      </div>
      {draft && (
        <Editor
          key={draft.kind + draft.id}
          draft={draft}
          open={open}
          close={() => open(undefined)}
          print={print}
        />
      )}
      <div className="paper">
        {paper.map((r) => (
          <article key={r.id}>
            <div className="letterhead">
              {c.Logo && <img alt="" className="companyMark" src={c.Logo} />}
              <div>
                <h2>{c.Organization}</h2>
                {c["Print header"] && <div>{c["Print header"]}</div>}
                <div className="contactLine">
                  {["Address", "Phone", "Email", "Website"]
                    .map((x) => (c as unknown as Fields)[x])
                    .filter(Boolean)
                    .join("  ·  ")}
                </div>
              </div>
            </div>
            <div className="recordHeading">
              <strong>{label(r.kind)}</strong>
              <b>{code(c, r)}</b>
            </div>
            <div className="recordMeta">
              {stamp(r.created, c)} · {r.owner} · {c.Desk}
            </div>
            {r.data.Photo && (
              <img className="photo" alt="" src={r.data.Photo} />
            )}
            <div className="printedFields">
              {(c["Print fields"]
                ? c["Print fields"]
                    .split(",")
                    .map((x) => [x.trim(), r.data[x.trim()]])
                : Object.entries(r.data)
              )
                .filter(
                  ([k, v]) =>
                    k !== "Attachment" &&
                    k !== "Photo" &&
                    v != null &&
                    v !== "",
                )
                .map(([x, v]) => (
                  <div key={x} className={x === "Notes" ? "wide" : ""}>
                    <span>
                      {t(x === "Assigned" && r.kind === "Visits" ? "Host" : x)}
                    </span>
                    <strong>
                      {x === "Status"
                        ? t(v)
                        : [
                              "Start",
                              "End",
                              "Due",
                              "Expected",
                              "Checkout",
                            ].includes(x) && typeof v === "string"
                          ? stamp(v, c)
                          : v}
                    </strong>
                  </div>
                ))}
            </div>
            {c["Print footer"] && (
              <div className="recordFooter">{c["Print footer"]}</div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
