import test from "node:test";
import assert from "node:assert/strict";
import { defaults, profiles, fields, demo, modules } from "./model.ts";
test("industry defaults are isolated", () => {
  assert.equal(profiles.length, 11);
  const clinic = defaults(0);
  clinic.modules.Queue = false;
  assert.equal(defaults(0).modules.Queue, true);
  assert.equal(defaults(2).modules.Bills, false);
  assert.equal(defaults(2).modules.Bookings, true);
  assert.ok(fields(defaults(3), "Visits").includes("Site"));
});
test("demo examples have a label and enabled register", () => {
  const d = demo();
  for (const row of d.seed) {
    assert.ok(row.data.Name);
    assert.ok(d.cfg.modules[row.kind] && modules.includes(row.kind));
  }
});
import { tr } from "./translations.ts";
test("register labels switch without translating free text", () => {
  const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  try {
    const prefs = { lang: "1" };
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: prefs,
    });
    assert.equal(tr("Patient register"), "रोगी रजिस्टर");
    prefs.lang = "2";
    assert.equal(tr("Patient register"), "रुग्ण नोंदवही");
    assert.equal(tr("मीरा शाह"), "मीरा शाह");
    prefs.lang = "0";
    assert.equal(tr("Patient register"), "Patient register");
  } finally {
    if (storage) Object.defineProperty(globalThis, "localStorage", storage);
    else delete globalThis.localStorage;
  }
});
import { visitorLabel, title } from "./model.ts";
test("staff labels never replace a visitor identity", () => {
  const c = { ...defaults(3), Host: "ADMIN", Entity: "RECEPTIONIST" };
  assert.equal(visitorLabel(c), "Visitor");
  assert.equal(title(c, "Visits"), "Visitor register");
  assert.equal(title(c, "Employees"), "Employee directory");
  assert.equal(visitorLabel(defaults(0)), "Patient");
});
