import { field, issue } from "./validation";
import { Regional } from "./regional";
import { tr } from "./translations";
import { createContext, useContext, useState } from "react";
import {
  choices,
  modules,
  operations,
  profiles,
  defaults,
  rights,
  demo,
  type Fields,
  type Config,
  type State,
  type Rights,
} from "./model";
import {
  Stethoscope,
  Hospital,
  Building2,
  HardHat,
  House,
  Scale,
  GraduationCap,
  Factory,
  Bed,
  BriefcaseBusiness,
  SlidersHorizontal,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
export type Send = (op: string, body?: object) => Promise<boolean>;
export const Context = createContext<{
  s: State;
  send: Send;
  t: (key: string) => string;
  busy: boolean;
  showLanguages: () => void;
}>(null!);
export const useDesk = () => useContext(Context);
const presets: Record<string, string[]> = {
  Desk: [
    "Front desk",
    "HQ Front Desk",
    "Main reception",
    "Site office",
    "Gate 1",
  ],
  "Working days": [
    "Monday – Friday",
    "Monday – Saturday",
    "Sunday – Thursday",
    "Every day",
  ],
  Hours: ["09:00 – 18:00", "10:00 – 19:00", "08:00 – 17:00", "24 hours"],
  Currency: ["INR", "USD", "EUR", "GBP", "AED", "SAR", "AUD", "CAD", "SGD"],
  Entity: ["Visitor", "Patient", "Guest", "Client", "Contractor", "Student"],
  Host: [
    "Employee",
    "Doctor",
    "Manager",
    "Teacher",
    "Site supervisor",
    "Department",
  ],
  Purpose: [
    "Work-related visit",
    "Project discussion",
    "Document submission",
    "Personal visit",
    "Business meeting",
    "Meeting",
    "Delivery",
    "Interview",
    "Consultation",
    "Site visit",
    "Collection",
    "Maintenance",
  ],
  "Visit type": ["First visit", "Follow-up", "Walk-in", "Scheduled"],
  Source: ["Walk-in", "Phone", "Email", "Website", "Referral", "Social media"],
  Carrier: [
    "India Post",
    "Blue Dart",
    "DTDC",
    "Delhivery",
    "DHL",
    "FedEx",
    "UPS",
  ],
  Storage: ["Front desk", "Locker", "Mail room", "Security office"],
  Designation: [
    "Manager",
    "Supervisor",
    "Receptionist",
    "Director",
    "Assistant",
    "Engineer",
  ],
  Location: ["Reception", "Main office", "Site office", "Gate", "Warehouse"],
  Category: [
    "Visitor",
    "Contractor",
    "Vendor",
    "Customer",
    "Employee",
    "General",
  ],
  Shift: ["Morning", "Afternoon", "Evening", "Night", "General"],
};
function Preset({
  options,
  caption,
  descriptions,
  name,
  value,
  set,
}: {
  options: string[];
  caption: string;
  descriptions?: Fields;
  name: string;
  value: string;
  set: (v: string) => void;
}) {
  const [custom, choose] = useState(false);

  const other = custom || (!!value && !options.includes(value));
  return (
    <div>
      <label>
        {tr(caption)}
        <select
          data-field={name}
          aria-label={tr(caption)}
          value={other ? "__other" : value}
          onChange={(e) => {
            const v = e.target.value;
            choose(v === "__other");
            if (v !== "__other") set(v);
          }}
        >
          <option value="">{tr("Select")}</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {descriptions?.[o] ?? tr(o)}
            </option>
          ))}
          <option value="__other">{tr("Custom")}</option>
        </select>
      </label>
      {other && (
        <label>
          {tr("Custom")} · {tr(caption)}
          <input
            value={value}
            onChange={(e) => {
              choose(true);
              set(e.target.value);
            }}
          />
        </label>
      )}
    </div>
  );
}
const passwordRule =
  "Administrator password needs 12 or more characters, including a letter and a number.";
function validPassword(v: string) {
  return (
    Array.from(v.trim()).length >= 12 && /\p{L}/u.test(v) && /\p{N}/u.test(v)
  );
}
export function Inputs({
  keys,
  d,
  change,
  labels = {},
  setup = false,
  kind = "",
}: {
  keys: string[];
  d: Fields;
  change: (v: Fields) => void;
  labels?: Fields;
  setup?: boolean;
  kind?: string;
}) {
  const { t, s } = useDesk();
  return (
    <div className="grid">
      {keys.map((k) => {
        let value = d[k] ?? "",
          props = {
            "data-field": k,
            value,
            onChange: (e: { target: { value: string } }) =>
              change({ ...d, [k]: e.target.value }),
          };
        const base = k.replace(/ [0-9]+$/, "");
        const lookup: Fields = {
          Assigned: kind === "Bookings" ? "Rooms" : "Employees",
          Department: "Departments",
          Service: "Services",
          "Bill ID": "Bills",
          Organizer: "Employees",
          Recipient: "Employees",
          Sender: "Contacts",
          "Found by": "Employees",
        };
        const source = kind && lookup[base];
        const descriptions: Fields = Object.create(null);
        let options = source
          ? Array.from(
              new Set(
                s.rows
                  .filter((r) => !r.deleted && r.kind === source)
                  .map((r) => {
                    if (source === "Bills") {
                      descriptions[String(r.id)] =
                        "#" + r.id + " · " + r.data.Name;
                      return String(r.id);
                    }
                    return r.data.Name;
                  })
                  .filter(Boolean),
              ),
            )
          : base === "Category" && kind !== "Visits"
            ? (
                {
                  Documents: ["Invoice", "Contract", "Letter", "Permit"],
                  Contacts: ["Client", "Supplier", "Partner"],
                  Notes: ["General", "Reminder", "Handover"],
                  "Lost and found": [
                    "Keys",
                    "Phone",
                    "Bag",
                    "Documents",
                    "Wallet",
                  ],
                } as Record<string, string[]>
              )[kind] || ["General", "Service", "Support", "Sales"]
            : presets[base];
        if (kind === "Visits" && k === "Assigned")
          options = [
            ...new Set([
              ...(options || []),
              "Senior management",
              "Director",
              "Project manager",
              "Site supervisor",
              "HR",
              "Accounts",
              "Reception",
            ]),
          ];
        if (kind === "Visits" && k === "Department")
          options = [
            ...new Set([
              ...(options || []),
              "Administration",
              "Operations",
              "HR",
              "Accounts",
              "Sales",
              "Projects",
              "Engineering",
              "Security",
            ]),
          ];
        if (
          (setup || kind || k === "Shift") &&
          Array.isArray(options) &&
          options.length
        )
          return (
            <Preset
              options={options}
              descriptions={descriptions}
              caption={labels[k] || k}
              key={k}
              name={k}
              value={value}
              set={(v) => change({ ...d, [k]: v })}
            />
          );
        const hint = setup
          ? k === "Password"
            ? passwordRule
            : k === "PIN"
              ? "Receptionist PIN needs 6 to 12 digits."
              : k === "Confirm password"
                ? "Passwords must match."
                : ""
          : "";
        const valid =
          k === "Password"
            ? validPassword(value)
            : k === "PIN"
              ? /^[0-9]{6,12}$/.test(value)
              : value === d.Password;
        return (
          <label key={k}>
            {t(labels[k] || k)}
            {choices[k] ? (
              <select {...props}>
                <option />
                {choices[k].map((o) => (
                  <option key={o} value={o}>
                    {tr(o)}
                  </option>
                ))}
              </select>
            ) : k === "Notes" ? (
              <textarea {...props} />
            ) : (
              <input
                {...props}
                aria-label={setup ? t(labels[k] || k) : undefined}
                data-setup={setup ? k : undefined}
                aria-invalid={hint && value ? !valid : undefined}
                aria-description={hint ? tr(hint) : undefined}
                autoComplete="off"
                list={k}
                type={
                  ["Start", "End", "Expected", "Due"].includes(k)
                    ? "datetime-local"
                    : ["Review", "Expiry"].includes(k)
                      ? "date"
                      : [
                            "Password",
                            "Confirm password",
                            "PIN",
                            "Repeat key",
                          ].includes(k)
                        ? "password"
                        : k === "Email"
                          ? "email"
                          : "text"
                }
              />
            )}
            {hint && (
              <span className="fieldHint" aria-live="polite">
                {value && valid ? "✓ " : ""}
                {tr(hint)}{" "}
                {k === "Password" && Array.from(value.trim()).length + "/12"}
              </span>
            )}
          </label>
        );
      })}
    </div>
  );
}
export function Permissions({
  value,
  set,
}: {
  value: Rights;
  set: (v: Rights) => void;
}) {
  const { t } = useDesk();
  return (
    <details>
      <summary>{t("Module permissions")}</summary>
      <table>
        <thead>
          <tr>
            <th>{tr("Register")}</th>
            {operations.map((o) => (
              <th key={o}>{tr(o)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {modules.map((k) => (
            <tr key={k}>
              <td>{tr(k)}</td>
              {operations.map((o) => (
                <td key={o}>
                  <input
                    disabled={
                      o === "sensitive"
                        ? k !== "Documents"
                        : o === "approve"
                          ? k !== "Restrictions"
                          : o === "refund" && k !== "Payments"
                    }
                    aria-label={k + " " + o}
                    type="checkbox"
                    checked={value[k]?.includes(o) ?? false}
                    onChange={(e) =>
                      set({
                        ...value,
                        [k]: e.target.checked
                          ? [...(value[k] || []), o]
                          : value[k].filter((x) => x !== o),
                      })
                    }
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
const icons = [
  Stethoscope,
  Hospital,
  Building2,
  HardHat,
  House,
  Scale,
  GraduationCap,
  Factory,
  Bed,
  BriefcaseBusiness,
  SlidersHorizontal,
];
export function Configuration({
  c,
  set,
  part,
}: {
  c: Config;
  set: (c: Config) => void;
  part: number;
}) {
  const { t } = useDesk();
  return (
    <>
      {part === 1 && (
        <>
          <h1>{t("Select your organization industry")}</h1>
          <p>
            {tr(
              "Preview the terminology and tools for your desk. You can change these later.",
            )}{" "}
          </p>
          <div className="tiles">
            {profiles.map(([name, entity, host, , extra], i) => {
              const Icon = icons[i];
              return (
                <button
                  type="button"
                  key={name}
                  className={c.Industry === name ? "selected" : ""}
                  onClick={() => {
                    const d = defaults(i);
                    set({
                      ...c,
                      Industry: name,
                      Entity: entity,
                      Host: host,
                      fields: { ...c.fields, ...d.fields },
                      modules: d.modules,
                    } as Config);
                  }}
                >
                  <Icon />
                  <span>
                    {t(name)}
                    <small>
                      {t(entity)} · {t(host)}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
          <article>
            <small>{tr("WORKSPACE PREVIEW")}</small>
            <h3>
              {c.Entity} → {c.Host}
            </h3>
            {c.fields.Visits} ·{" "}
            {modules.filter((k) => c.modules[k]).join(" · ")}
          </article>
        </>
      )}
      {part === 2 && (
        <>
          <h2>{t("Organization")}</h2>
          <div className="organization">
            <Inputs
              setup
              keys={[
                "Organization",
                "Desk",
                "Working days",
                "Hours",
                "Currency",
              ]}
              d={c as unknown as Fields}
              change={(d) => set(d as unknown as Config)}
            />
            {Object.entries({
              "Contact and registration": [
                "Address",
                "Phone",
                "Email",
                "Website",
                "Registration",
              ],
              "Visitor and host labels": ["Entity", "Host", "Prefix"],
              Holidays: ["Holidays"],
              "Print settings": [
                "Print header",
                "Print fields",
                "Print footer",
              ],
            }).map(([name, keys]) => (
              <details key={name}>
                <summary>{t(name)}</summary>
                {name === "Visitor and host labels" && (
                  <p>
                    {tr(
                      "Entity is the person arriving. Host is the person they are meeting.",
                    )}
                  </p>
                )}
                <Inputs
                  setup
                  keys={keys}
                  labels={{
                    Entity: "Person arriving",
                    Host: "Person being visited",
                  }}
                  d={c as unknown as Fields}
                  change={(d) => set(d as unknown as Config)}
                />
              </details>
            ))}
            <Regional c={c} set={set} />
            <details>
              <summary>{tr("Logo")}</summary>
              <label>
                {tr("Logo")}{" "}
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  data-logo="true"
                  onChange={async (e) => {
                    const input = e.currentTarget,
                      file = input.files?.[0];
                    if (!file) return;
                    if (file.size > 5 * 1024 * 1024) {
                      input.value = "";
                      issue(input, "Choose a PNG or JPEG logo up to 5 MB.");
                      return;
                    }
                    try {
                      if (!["image/png", "image/jpeg"].includes(file.type))
                        throw Error();
                      const image = await createImageBitmap(file);
                      try {
                        if (!input.isConnected || input.files?.[0] !== file)
                          return;
                        const canvas = document.createElement("canvas"),
                          scale = Math.min(
                            1,
                            1200 / Math.max(image.width, image.height),
                          );
                        canvas.width = Math.max(
                          1,
                          Math.round(image.width * scale),
                        );
                        canvas.height = Math.max(
                          1,
                          Math.round(image.height * scale),
                        );
                        canvas
                          .getContext("2d")!
                          .drawImage(image, 0, 0, canvas.width, canvas.height);
                        set({ ...c, Logo: canvas.toDataURL(file.type, 0.94) });
                      } finally {
                        image.close();
                      }
                    } catch {
                      input.value = "";
                      issue(input, "Choose a valid PNG or JPEG logo.");
                    }
                  }}
                />
              </label>
              <p>
                PNG / JPEG · {tr("Up to 5 MB")} ·{" "}
                {tr("Shown on prints and PDFs")}
              </p>
              {c.Logo && (
                <div className="bar">
                  <img
                    className="logoPreview"
                    alt={c.Organization}
                    src={c.Logo}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      const input = e.currentTarget
                        .closest("details")
                        ?.querySelector("input");
                      if (input) input.value = "";
                      set({ ...c, Logo: "" });
                    }}
                  >
                    {tr("Remove logo")}
                  </button>
                </div>
              )}
            </details>
          </div>
        </>
      )}
      {part === 3 && (
        <>
          <h2>{t("Modules")}</h2>
          <p>
            {tr(
              "Rename each register and add comma-separated fields. End required labels with *.",
            )}{" "}
          </p>
          <table>
            <thead>
              <tr>
                <th>{tr("Enabled")}</th>
                <th>{tr("Display name")}</th>
                <th>{tr("Extra fields")}</th>
              </tr>
            </thead>
            <tbody>
              {modules.map((k) => (
                <tr key={k}>
                  <td>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!c.modules[k]}
                        onChange={(e) =>
                          set({
                            ...c,
                            modules: { ...c.modules, [k]: e.target.checked },
                          } as Config)
                        }
                      />
                      {t(k)}
                    </label>
                  </td>
                  {(["labels", "fields"] as const).map((key) => (
                    <td key={key}>
                      <input
                        aria-label={k + " " + key}
                        value={c[key][k] || ""}
                        onChange={(e) =>
                          set({
                            ...c,
                            [key]: { ...c[key], [k]: e.target.value },
                          })
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
import { Transfer } from "./transfer";
export function Setup() {
  const { showLanguages } = useDesk();
  const { s, send, t, busy } = useDesk(),
    [team, staff] = useState<{ d: Fields; r: Rights }[]>([]),
    [step, go] = useState(0),
    [c, set] = useState(() => s.draft || defaults(0)),
    [a, edit] = useState<Fields>({ Shift: "Morning" }),
    [grants, assign] = useState(rights),
    [key] = useState(() => crypto.randomUUID()),
    [accepted, accept] = useState(false);
  const steps = [
    "Welcome",
    "Industry",
    "Organization",
    "Modules",
    "Accounts",
    "Review",
  ];
  return (
    <div className="wizard">
      <aside>
        <small>{tr("OPENRECEPTION · SETUP")}</small>
        <h2>{t("Initial workstation setup")}</h2>
        {steps.map((x, i) => (
          <button
            className={step === i ? "selected" : ""}
            key={x}
            disabled={i > step}
            onClick={() => go(i)}
          >
            <b>{i < step ? "✓" : i + 1}</b>
            {t(x)}
          </button>
        ))}
        <article>
          <ShieldCheck /> {t("Offline workspace")}
          <p>
            {t(
              "Your records stay on this computer. No cloud account is required.",
            )}
          </p>
        </article>
      </aside>
      <main>
        <small>
          {tr("STEP 0")}
          {step + 1} / 06
        </small>
        {step === 0 && (
          <>
            <h1>{t("Welcome to OpenReception")}</h1>
            <Transfer incoming />
            <button type="button" onClick={showLanguages}>
              {t("Choose language")}
            </button>
            <article>
              <h2>{tr("Source-available · Draft license")}</h2>
              {tr(
                "Free for personal and internal business use. Internal modification and free redistribution with notices are permitted under the draft terms. Resale requires authorization. See LICENSE for full terms.",
              )}{" "}
              <p>
                {tr(
                  "Use fictional data during evaluation. Restrict access to this Windows account and protect all exported files.",
                )}{" "}
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => accept(e.target.checked)}
                />
                {t("I acknowledge the draft terms")}
              </label>
            </article>
          </>
        )}
        <Configuration c={c} set={set} part={step} />
        {step === 4 && (
          <>
            <h2>{t("Accounts")}</h2>
            <Inputs
              setup
              keys={[
                "Administrator",
                "Username",
                "Password",
                "Confirm password",
                "Receptionist",
                "Employee ID",
                "PIN",
                "Shift",
              ]}
              d={a}
              change={edit}
            />
            <Permissions value={grants} set={assign} />
            {team.map(({ d, r }, i) => (
              <article key={i}>
                <Inputs
                  setup
                  keys={["Receptionist", "Employee ID", "PIN", "Shift"]}
                  d={d}
                  change={(value) =>
                    staff(
                      team.map((p, n) => (i === n ? { ...p, d: value } : p)),
                    )
                  }
                />
                <Permissions
                  value={r}
                  set={(value) =>
                    staff(
                      team.map((p, n) => (i === n ? { ...p, r: value } : p)),
                    )
                  }
                />
                <button onClick={() => staff(team.filter((_, n) => n !== i))}>
                  {tr("Remove")}{" "}
                </button>
              </article>
            ))}
            <button
              onClick={() =>
                staff([...team, { d: { Shift: "Morning" }, r: rights }])
              }
            >
              {t("Add receptionist")}
            </button>
            <article>
              {tr(
                "Store this recovery key securely offline. It resets the administrator password only on this Windows profile. Losing both may lock you out.",
              )}{" "}
              <h3>
                <code>{key}</code>
              </h3>
              <Inputs setup keys={["Repeat key"]} d={a} change={edit} />
            </article>
          </>
        )}
        {step === 5 && (
          <article>
            <h1>{c.Organization}</h1>
            {c.Industry} · {c.Desk} · {c.Hours}
            <p>{modules.filter((k) => c.modules[k]).join(" · ")}</p>
            <h3>
              {a.Administrator} ·{" "}
              {[a.Receptionist, ...team.map((p) => p.d.Receptionist)].join(
                " · ",
              )}
            </h3>
            <label>
              {tr("Automatic snapshots")}{" "}
              <select
                value={c.backupHours || 0}
                onChange={(e) =>
                  set({ ...c, backupHours: Number(e.target.value) })
                }
              >
                <option value={0}>{tr("Manual only")}</option>
                <option value={24}>{tr("Daily")}</option>
                <option value={168}>{tr("Weekly")}</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!c.backupExit}
                onChange={(e) => set({ ...c, backupExit: e.target.checked })}
              />
              {tr("Backup on exit")}{" "}
            </label>
            {tr(
              "Encrypted local storage · Select an external drive in Administration. Keep your Windows profile and desk.key safe.",
            )}{" "}
          </article>
        )}
        <footer>
          {step > 0 && (
            <button onClick={() => go(step - 1)}>{t("Back")}</button>
          )}
          <button className="push" onClick={() => send("demo", demo())}>
            {t("Explore demo")}
          </button>
          <button
            className="primary"
            disabled={busy || !accepted}
            onClick={() => {
              if (step === 2 || step === 4) {
                for (const el of document.querySelectorAll<HTMLInputElement>(
                  ".wizard input[data-setup]",
                )) {
                  const k = el.dataset.setup!,
                    v = el.value.trim();
                  const issue =
                    step === 2
                      ? k === "Organization" && !v
                        ? "Required"
                        : ""
                      : k === "Password" && !validPassword(v)
                        ? passwordRule
                        : k === "Confirm password" && el.value !== a.Password
                          ? "Passwords must match."
                          : k === "PIN" && !/^[0-9]{6,12}$/.test(v)
                            ? "Receptionist PIN needs 6 to 12 digits."
                            : k === "Repeat key" && el.value !== key
                              ? "Check the recovery key."
                              : !v
                                ? "Required"
                                : "";
                  if (issue) {
                    el.focus();
                    el.setCustomValidity(tr(issue));
                    el.reportValidity();
                    el.setCustomValidity("");
                    return;
                  }
                }
              }
              if (step === 5)
                void send("setup", {
                  cfg: c,
                  ...a,
                  Recovery: key,
                  rights: grants,
                  team: team.map((p) => ({ ...p.d, rights: p.r })),
                });
              else {
                if (step > 0 && step < 4) void send("draft", { cfg: c });
                go(step + 1);
              }
            }}
          >
            {t(step === 5 ? "Complete setup" : "Continue")} <ArrowRight />
          </button>
        </footer>
      </main>
    </div>
  );
}
export function Login() {
  const { s, send, t, busy } = useDesk(),
    [mode, tab] = useState(0),
    [id, select] = useState(s.people[0]?.id || ""),
    [secret, set] = useState(""),
    [user, edit] = useState(""),
    [pass, reset] = useState("");
  return (
    <div className="login">
      <aside>
        <small>{s.org}</small>
        <h1>{t("Select receptionist")}</h1>
        {s.people.map((p) => (
          <button
            key={p.id}
            className={!mode && id === p.id ? "selected" : ""}
            onClick={() => {
              select(p.id);
              tab(0);
              set("");
            }}
          >
            <b>{p.name[0]}</b>
            {p.name}
            <small>{p.shift}</small>
          </button>
        ))}
        <p>{tr("Forgot your PIN? Ask your administrator to reset it.")}</p>
        <button onClick={() => send("demo", demo())}>
          {t("Explore demo")}
        </button>
      </aside>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (mode === 2 && !validPassword(pass))
            return void issue(field("next"), passwordRule);
          void send("login", {
            login: mode ? user : id,
            secret,
            recover: mode === 2,
            new: pass,
          });
          set("");
        }}
      >
        <div className="bar">
          {["PIN", "Administrator", "Recovery"].map((x, i) => (
            <button
              type="button"
              key={i}
              className={mode === i ? "selected" : ""}
              onClick={() => {
                tab(i);
                set("");
              }}
            >
              {t(x)}
            </button>
          ))}
        </div>
        <h2>
          {mode ? t("Administrator") : s.people.find((p) => p.id === id)?.name}
        </h2>
        {!!mode && (
          <label>
            {t("Username")}
            <input
              required
              value={user}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
        )}
        <label>
          {t(["PIN", "Password", "Recovery key"][mode])}
          <input
            autoFocus
            pattern={mode === 0 ? "[0-9]{6,12}" : undefined}
            required
            type="password"
            data-field="secret"
            value={secret}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {mode === 2 && (
          <label>
            {tr("New password")}{" "}
            <input
              required
              type="password"
              data-field="next"
              value={pass}
              onChange={(e) => reset(e.target.value)}
            />
          </label>
        )}
        {!mode && (
          <div className="tiles">
            {"123456789C0⌫".split("").map((n) => (
              <button
                type="button"
                key={n}
                onClick={() =>
                  set(
                    n === "C"
                      ? ""
                      : n === "⌫"
                        ? secret.slice(0, -1)
                        : secret + n,
                  )
                }
              >
                {n}
              </button>
            ))}
          </div>
        )}
        <button className="primary" disabled={busy}>
          {t(mode === 2 ? "Reset password" : "Unlock and start shift")}
        </button>
      </form>
    </div>
  );
}
