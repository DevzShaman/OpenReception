import { issue, field } from "./validation";
import { tr } from "./translations";
import { modules, type Config, type Fields } from "./model";
export function Profile({ c, set }: { c: Config; set: (c: Config) => void }) {
  const profile = {
    Industry: c.Industry,
    Host: c.Host,
    Entity: c.Entity,
    Prefix: c.Prefix,
    modules: c.modules,
    labels: c.labels,
    fields: c.fields,
  };
  async function load(file: File) {
    try {
      if (file.size > 100000) throw Error();
      const raw = JSON.parse(await file.text());
      const read = (x: unknown) => {
        if (typeof x !== "string" || x.length > 1000) throw Error();
        return x;
      };
      const map = (obj: Fields) =>
        Object.fromEntries(modules.map((k) => [k, read(obj[k] ?? "")]));
      set({
        ...c,
        Industry: read(raw.Industry),
        Host: read(raw.Host),
        Entity: read(raw.Entity),
        Prefix: read(raw.Prefix),
        labels: map(raw.labels),
        fields: map(raw.fields),
        modules: Object.fromEntries(
          modules.map((k) => [k, raw.modules[k] === true]),
        ),
      });
    } catch {
      issue(
        field("profileFile"),
        "Select a valid OpenReception profile JSON file.",
      );
    }
  }
  return (
    <article>
      <h3>{tr("Custom profile")}</h3>
      <label>
        {tr("Profile name")}{" "}
        <input
          value={c.Industry}
          onChange={(e) => set({ ...c, Industry: e.target.value })}
        />
      </label>
      <p>
        {tr(
          "Export a copy to reuse or customize. Import updates the preview. Save to apply it.",
        )}{" "}
      </p>
      <a
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(profile, null, 2))
        }
        download="profile.json"
      >
        {tr("Export profile")}{" "}
      </a>
      <label>
        {tr("Import profile")}{" "}
        <input
          data-field="profileFile"
          type="file"
          accept=".json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void load(file);
          }}
        />
      </label>
    </article>
  );
}
