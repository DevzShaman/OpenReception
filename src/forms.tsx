import { field, issue } from "./validation";
import { tr } from "./translations";
import { useState } from "react";
import { modules, fields, type Config, type Fields } from "./model";
import { useDesk } from "./ui";
export type Extra = {
  label: string;
  type: string;
  options: string;
  required: boolean;
  hidden: boolean;
  when: string;
  equals: string;
  initial: string;
  hint: string;
};
const fresh: Extra = {
  label: "",
  type: "text",
  options: "",
  required: false,
  hidden: false,
  when: "",
  equals: "",
  initial: "",
  hint: "",
};
export function FormSettings({
  c,
  set,
}: {
  c: Config;
  set: (v: Config) => void;
}) {
  const [k, select] = useState("Visits"),
    [draft, edit] = useState(fresh);
  const extras = c.extras?.[k] || [];
  function update(a: Extra[]) {
    set({ ...c, extras: { ...c.extras, [k]: a } });
  }
  const [sample, fill] = useState<Fields>({});
  return (
    <article>
      <h2>{tr("Additional registration fields")}</h2>
      <label>
        {tr("Register")}{" "}
        <select
          value={k}
          onChange={(e) => {
            select(e.target.value);
            edit(fresh);
            fill({});
          }}
        >
          {modules.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      {extras.map((x, i) => (
        <div className="bar" key={x.label}>
          <strong>{x.label}</strong>
          {x.type} {x.required ? tr("Required") : ""}
          <button onClick={() => edit(x)}>{tr("Edit")}</button>
          <button
            disabled={!i}
            onClick={() => {
              let a = extras.slice();
              a.splice(i, 1);
              a.splice(i - 1, 0, x);
              update(a);
            }}
          >
            {tr("Move up")}{" "}
          </button>
          <button
            onClick={() =>
              update(
                extras.map((z) => (z === x ? { ...z, hidden: !z.hidden } : z)),
              )
            }
          >
            {x.hidden ? tr("Show") : tr("Archive")}
          </button>
        </div>
      ))}
      <div className="grid">
        <label>
          {tr("Field label")}{" "}
          <input
            data-field="extraLabel"
            value={draft.label}
            onChange={(e) => edit({ ...draft, label: e.target.value })}
          />
        </label>
        <label>
          {tr("Type")}{" "}
          <select
            value={draft.type}
            onChange={(e) => edit({ ...draft, type: e.target.value })}
          >
            {[
              "text",
              "textarea",
              "number",
              "decimal",
              "currency",
              "tel",
              "email",
              "date",
              "time",
              "datetime-local",
              "dropdown",
              "checkbox",
              "Employees",
              "Departments",
              "Contacts",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {(["initial", "hint", "options", "when", "equals"] as const).map(
          (key, i) =>
            (key === "options" && draft.type !== "dropdown") ||
            (key === "equals" && !draft.when) ? null : key === "when" ? (
              <label key={key}>
                {tr("Show when field")}
                <select
                  value={draft.when}
                  onChange={(e) =>
                    edit({ ...draft, when: e.target.value, equals: "" })
                  }
                >
                  <option value="">{tr("Always")}</option>
                  {fields(c, k)
                    .concat(
                      "Status",
                      extras.map((x) => x.label),
                    )
                    .filter((x) => x !== draft.label)
                    .map((x) => (
                      <option key={x} value={x}>
                        {tr(x)}
                      </option>
                    ))}
                </select>
              </label>
            ) : (
              <label key={key}>
                {
                  [
                    "Default value",
                    "Help text",
                    "Dropdown values, comma separated",
                    "Show when field",
                    "Equals",
                  ][i]
                }
                <input
                  data-field={key === "options" ? "extraOptions" : undefined}
                  value={draft[key]}
                  onChange={(e) => edit({ ...draft, [key]: e.target.value })}
                />
              </label>
            ),
        )}
        <label>
          <input
            type="checkbox"
            checked={draft.required}
            onChange={(e) => edit({ ...draft, required: e.target.checked })}
          />
          {tr("Required")}{" "}
        </label>
      </div>
      <button
        onClick={() => {
          if (
            draft.type === "dropdown" &&
            !draft.options.split(",").some((x) => x.trim())
          )
            return void issue(
              field("extraOptions"),
              "Enter at least one choice.",
            );
          if (
            !draft.label.trim() ||
            [
              ...fields(c, k),
              "Status",
              "Photo",
              "Attachment",
              "Filename",
              "Total minor",
              "Signed minor",
              "Balance",
              "Items",
              "Checkout",
              "__proto__",
              "constructor",
            ].includes(draft.label) ||
            draft.label !== draft.label.trim()
          )
            return void issue(
              field("extraLabel"),
              "Use a unique label without surrounding spaces",
            );
          update(
            extras.some((x) => x.label === draft.label)
              ? extras.map((x) => (x.label === draft.label ? draft : x))
              : [...extras, draft],
          );
          edit(fresh);
        }}
      >
        {tr("Add or update field")}{" "}
      </button>
      <h3>{tr("Preview")}</h3>
      <ExtraFields extras={extras} data={sample} change={fill} />
    </article>
  );
}
export function ExtraFields({
  extras,
  data,
  change,
}: {
  extras: Extra[];
  data: Fields;
  change: (d: Fields) => void;
}) {
  const { s } = useDesk();
  return (
    <div className="grid">
      {extras
        .filter((x) => !x.hidden && (!x.when || data[x.when] === x.equals))
        .map((x) => {
          const props = {
            value: data[x.label] ?? x.initial,
            required: x.required,
            onChange: (e: { target: { value: string } }) =>
              change({ ...data, [x.label]: e.target.value }),
          };
          const options =
            x.type === "dropdown"
              ? x.options.split(",").map((t) => t.trim())
              : ["Employees", "Departments", "Contacts"].includes(x.type)
                ? s.rows
                    .filter((r) => !r.deleted && r.kind === x.type)
                    .map((r) => r.data.Name)
                : null;
          return (
            <label key={x.label}>
              {x.label}
              {x.required ? " *" : ""}
              {options ? (
                <select {...props}>
                  <option />
                  {options.map((v, i) => (
                    <option key={i}>{v}</option>
                  ))}
                </select>
              ) : x.type === "textarea" ? (
                <textarea {...props} />
              ) : x.type === "checkbox" ? (
                <input
                  type="checkbox"
                  checked={props.value === "Yes"}
                  required={x.required}
                  onChange={(e) =>
                    change({
                      ...data,
                      [x.label]: e.target.checked ? "Yes" : "No",
                    })
                  }
                />
              ) : (
                <input
                  {...props}
                  type={
                    ["decimal", "currency"].includes(x.type) ? "number" : x.type
                  }
                  step={
                    x.type === "decimal"
                      ? "any"
                      : x.type === "currency"
                        ? "0.01"
                        : undefined
                  }
                />
              )}
              <small>{x.hint}</small>
            </label>
          );
        })}
    </div>
  );
}
