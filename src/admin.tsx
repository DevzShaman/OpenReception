import { field, issue } from "./validation";
import { tr } from "./translations";
import { Transfer } from "./transfer";
import { FormSettings } from "./forms";
import { Maintenance } from "./maintenance";
import { Profile } from "./profile";
import { useState } from "react";
import { Configuration, Inputs, Permissions, useDesk } from "./ui";
import { rights, type Account, type Fields } from "./model";
export function Admin() {
  const { s, send, t, busy } = useDesk();
  const [c, set] = useState(s.cfg),
    [part, go] = useState(2);
  const fresh: Account = {
    "Employee ID": "",
    Receptionist: "",
    Shift: "",
    rights,
    active: true,
  };
  const [a, edit] = useState(fresh);
  const [newRole, role] = useState("");
  const group = a.rights.$group?.[0] || "";
  const inherited = group ? s.cfg.groups?.[group] || {} : {};
  const effective = { ...inherited, ...a.rights };
  async function storeRole() {
    const name = newRole.trim();
    if (
      !name ||
      name.startsWith("$") ||
      name.length > 60 ||
      Object.hasOwn(Object.prototype, name)
    )
      return void issue(field("group"), "Choose a short group name");
    const base = Object.fromEntries(
      Object.entries(effective).filter(([k]) => !k.startsWith("$")),
    );
    if (
      s.cfg.groups?.[name] &&
      !confirm("Update permissions for all members of " + name + "?")
    )
      return;
    const groups = { ...s.cfg.groups, [name]: base };
    if (await send("configure", { cfg: { ...s.cfg, groups } })) {
      set({ ...c, groups });
      role("");
      edit({ ...a, rights: { $group: [name] } });
    }
  }
  return (
    <>
      <h1>{t("Administration")}</h1>
      <div className="bar">
        {[
          "Accounts",
          "Industry",
          "Organization",
          "Modules",
          "Backups",
          "Maintenance",
        ].map((n, i) => (
          <button
            key={n}
            className={part === i ? "selected" : ""}
            onClick={() => go(i)}
          >
            {t(n)}
          </button>
        ))}
      </div>
      {part === 5 ? (
        <Maintenance />
      ) : part === 0 ? (
        <article>
          <div className="bar">
            <button onClick={() => edit(fresh)}>
              {tr("New receptionist")}
            </button>
            {s.accounts.map((r) => (
              <button key={r["Employee ID"]} onClick={() => edit(r)}>
                {r.Receptionist} · {r["Employee ID"]}
              </button>
            ))}
          </div>
          <p>
            {tr(
              "Saving an existing employee ID updates that account. Leave PIN blank to keep it.",
            )}{" "}
          </p>
          <Inputs
            keys={["Receptionist", "Employee ID", "Shift", "PIN"]}
            d={a as unknown as Fields}
            change={(v) => edit(v as unknown as Account)}
          />
          <label>
            <input
              type="checkbox"
              checked={a.active}
              onChange={(e) => edit({ ...a, active: e.target.checked })}
            />
            {tr("Active")}{" "}
          </label>
          {!s.demo && (
            <details>
              <summary>{tr("Change administrator password")}</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(
                    "password",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                }}
              >
                <label>
                  {tr("Current password")}{" "}
                  <input required name="current" type="password" />
                </label>
                <label>
                  {tr("New password")}{" "}
                  <input
                    required
                    minLength={12}
                    pattern="(?=.*\p{L})(?=.*\p{N}).{12,}"
                    title="12 or more characters including a letter and a number"
                    name="next"
                    type="password"
                  />
                </label>
                <button>{tr("Change and lock")}</button>
              </form>
            </details>
          )}
          <label>
            {tr("Permission group")}{" "}
            <select
              value={group}
              onChange={(e) =>
                edit({
                  ...a,
                  rights: e.target.value
                    ? { $group: [e.target.value] }
                    : rights,
                })
              }
            >
              <option value="">{tr("Individual permissions")}</option>
              {Object.keys(s.cfg.groups || {}).map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          {group && (
            <p>
              {tr(
                "Editing a module overrides the group for that module. Reselect the group to restore inherited settings.",
              )}{" "}
            </p>
          )}
          <Permissions
            value={effective}
            set={(next) => {
              const overrides = Object.fromEntries(
                Object.entries(next).filter(
                  ([k, v]) =>
                    !k.startsWith("$") &&
                    JSON.stringify(v) !== JSON.stringify(inherited[k]),
                ),
              );
              edit({
                ...a,
                rights: group ? { ...overrides, $group: [group] } : overrides,
              });
            }}
          />
          <div className="bar">
            <label>
              {tr("Save these permissions as a group")}{" "}
              <input
                data-field="group"
                value={newRole}
                onChange={(e) => role(e.target.value)}
              />
            </label>
            <button disabled={busy || !newRole} onClick={storeRole}>
              {tr("Save group")}{" "}
            </button>
          </div>
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              for (const x of ["Receptionist", "Employee ID"] as const)
                if (!a[x]?.trim()) return void issue(field(x), "Required");
              if (
                (a.PIN ||
                  !s.accounts.some(
                    (r) => r["Employee ID"] === a["Employee ID"],
                  )) &&
                !/^[0-9]{6,12}$/.test(a.PIN || "")
              )
                return void issue(
                  field("PIN"),
                  "Receptionist PIN needs 6 to 12 digits.",
                );
              if (
                confirm("Save account " + a["Employee ID"] + "?") &&
                (await send("account", { data: a }))
              )
                edit(fresh);
            }}
          >
            {t("Save")}
          </button>
        </article>
      ) : part === 4 ? (
        <article>
          <h2>{tr("Encrypted snapshots")}</h2>
          <p>{s.cfg.backupLocation || "Local Snapshots folder"}</p>
          <div className="bar">
            <button disabled={s.demo || busy} onClick={() => send("location")}>
              {tr("Choose backup folder")}{" "}
            </button>
            {s.cfg.backupLocation && (
              <button onClick={() => send("location", { clear: true })}>
                {tr("Use local snapshots")}{" "}
              </button>
            )}
          </div>
          <Transfer />
          <p>
            {tr(
              "Automatic snapshots use the local Snapshots folder. The interval is checked each minute while signed in. Keep external backups as well.",
            )}{" "}
          </p>
          <div className="grid">
            <label>
              {tr("Interval in hours · 0 to disable")}{" "}
              <input
                type="number"
                min={0}
                max={8760}
                value={c.backupHours ?? 0}
                onChange={(e) => set({ ...c, backupHours: +e.target.value })}
              />
            </label>
            <label>
              {tr("Keep latest copies · 1–365")}{" "}
              <input
                type="number"
                min={1}
                max={365}
                value={c.backupKeep ?? 10}
                onChange={(e) => set({ ...c, backupKeep: +e.target.value })}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!c.backupExit}
                onChange={(e) => set({ ...c, backupExit: e.target.checked })}
              />
              {tr("Backup on exit")}{" "}
            </label>
            <button
              disabled={s.demo || busy}
              onClick={() => send("configure", { cfg: c })}
            >
              {tr("Save schedule")}{" "}
            </button>
          </div>
          <p>
            {tr(
              "Choose a new file on a trusted drive. Restore requires the original workspace key and Windows account. A safety copy is created before replacement.",
            )}{" "}
          </p>
          <div className="bar">
            <button disabled={s.demo || busy} onClick={() => send("backup")}>
              {tr("Create backup")}{" "}
            </button>
            <button disabled={s.demo || busy} onClick={() => send("preview")}>
              {tr("Verify and restore")}{" "}
            </button>
          </div>
        </article>
      ) : (
        <>
          {part === 1 && <Profile c={c} set={set} />}
          <Configuration c={c} set={set} part={part} />
          {part === 3 && <FormSettings c={c} set={set} />}
          <footer>
            <button
              className="primary"
              disabled={busy}
              onClick={() => send("configure", { cfg: c })}
            >
              {t("Save")}
            </button>
          </footer>
        </>
      )}
    </>
  );
}
