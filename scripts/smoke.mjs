import { schema, defaults, modules } from "../src/model.ts";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import {
  readFileSync,
  copyFileSync,
  mkdtempSync,
  writeFileSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
mkdirSync("qa", { recursive: true });
const started = performance.now();
const dir = process.env.DESK_TEST_DIR
  ? resolve(process.env.DESK_TEST_DIR)
  : mkdtempSync(resolve("qa/run-"));
const exe = dir + "/openreception.exe";
if (!process.env.DESK_TEST_DIR) {
  copyFileSync("src-tauri/target/release/openreception.exe", exe);
  writeFileSync(dir + "/portable.ini", "");
}
assert.ok(existsSync(dir + "/portable.ini"));
assert.ok(
  !existsSync(dir + "/Workspace"),
  "Smoke tests require a fresh portable directory",
);
const port = 20000 + Math.floor(Math.random() * 20000);
const app = spawn(exe, [], {
  cwd: dir,
  windowsHide: true,
  env: {
    ...process.env,
    WEBVIEW2_USER_DATA_FOLDER: dir + "/web",
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=" + port,
  },
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let browser, p;
try {
  for (let i = 0; i < 60 && !browser; i++) {
    await sleep(350);
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:" + port);
    } catch {}
  }
  assert.ok(browser, "Test WebView unavailable");
  p = browser.contexts()[0].pages()[0];
  p.setDefaultTimeout(20000);
  await p.context().setOffline(true);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (txt) =>
    p.getByRole("button", { name: txt, exact: true }).first().click();
  const shot = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "screenshots/" + name + ".png" });
  };
  await p.getByText("Welcome to OpenReception").waitFor();
  console.log(
    "Elapsed through debugger connection and visible welcome",
    Math.round(performance.now() - started),
    "ms",
  );
  await click("Choose language");
  const search = p.getByRole("searchbox");
  await shot("languages");
  await search.fill("ગુજરાતી");
  await search.press("Enter");
  await p.getByText("OpenReception માં આપનું સ્વાગત છે").waitFor();
  await p.getByLabel("Language", { exact: true }).selectOption("4");
  await p.getByText("OpenReception உங்களை வரவேற்கிறது").waitFor();
  await p.getByLabel("Language", { exact: true }).selectOption("5");
  await click("Buscar idiomas");
  await search.fill("Hindi");
  await search.press("Enter");
  await p.getByText("OpenReception में आपका स्वागत है").waitFor();
  await p.getByLabel("Language", { exact: true }).selectOption("2");
  await p.getByText("OpenReception मध्ये आपले स्वागत आहे").waitFor();
  await p.getByLabel("Language", { exact: true }).selectOption("0");
  await p.getByRole("checkbox").check();
  await click("Continue");
  await shot("industry");
  await click("Explore demo");
  await p.getByText("Reception overview").waitFor();
  await shot("overview");
  await click("Call next");
  await p.getByText("Called", { exact: true }).first().waitFor();
  const waitingLobby = p.context().waitForEvent("page", { timeout: 15000 });
  await click("Lobby display");
  const lobby = await waitingLobby;
  await lobby
    .getByText(/^T-\d+$/)
    .first()
    .waitFor({ timeout: 12000 });
  assert.ok(!(await lobby.locator("body").innerText()).includes("Aarav"));
  assert.equal(
    await lobby.evaluate(async () => {
      try {
        await window.__TAURI_INTERNALS__.invoke("request", {
          p: { op: "state" },
        });
        return false;
      } catch {
        return true;
      }
    }),
    true,
  );
  await lobby.screenshot({ path: "screenshots/lobby.png" });
  await p.bringToFront();
  await click("Check in Patient");
  const panel = p.locator("form.panel");
  await click("Save");
  await panel
    .locator(".field-error")
    .getByText("Required", { exact: true })
    .or(panel.locator(".field-error"))
    .first()
    .waitFor({ timeout: 2500 });
  assert.equal(
    await panel
      .locator("[data-field=Name]")
      .evaluate((e) => e === document.activeElement),
    true,
  );
  await panel.locator("[data-field=Name]").fill("Tara Singh");
  assert.equal(await panel.locator(".field-error").count(), 0);
  await panel.locator("[data-field=Category]").selectOption("Visitor");
  await panel.locator("[data-field=Purpose]").selectOption("__other");
  await panel.getByLabel("Custom · Purpose").fill("Follow-up consultation");
  const details = panel.locator("summary").filter({ hasText: "More details" });
  await details.click();
  await panel.locator("[data-field=Email]").fill("invalid");
  await click("Save");
  await panel.locator(".field-error").first().waitFor({ timeout: 2500 });
  await panel.locator("[data-field=Email]").fill("sample@example.org");
  await details.click();
  await shot("entry");
  await click("Save");
  await p.getByText("Tara Singh").first().waitFor();
  await p.locator(".registers button").first().click();
  await shot("register");
  for (const lang of ["1", "2", "0"]) {
    await p.getByLabel("Language", { exact: true }).selectOption(lang);
    await p.getByText("Tara Singh", { exact: true }).first().waitFor();
  }
  let pdfMessage = "";
  p.on("dialog", async (d) => {
    pdfMessage = d.message();
    await d.accept();
  });
  await click("PDF");
  for (let i = 0; i < 100 && !pdfMessage.startsWith("Saved "); i++)
    await sleep(100);
  assert.ok(pdfMessage.startsWith("Saved "), pdfMessage);
  for (const [width, height] of [
    [1366, 768],
    [1600, 900],
    [1920, 1080],
    [960, 640],
  ]) {
    await p.setViewportSize({ width, height });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await p.setViewportSize({ width: 1280, height: 800 });
  await click("Theme");
  await shot("dark");
  await click("Theme");
  await click("Exit demo");
  await lobby.getByText("Display paused").waitFor({ timeout: 9000 });
  await lobby.close();
  await p.getByText("Welcome to OpenReception").waitFor();
  const request = (body) =>
    p.evaluate(
      (p) => window.__TAURI_INTERNALS__.invoke("request", { p }),
      body,
    );
  const password = randomUUID() + "5";
  await p.getByRole("checkbox").check();
  await click("Continue");
  await p.getByText("Corporate office", { exact: false }).first().click();
  await click("Continue");
  await p.getByLabel("Organization", { exact: true }).fill("Example Office");
  const field = (name) =>
    ["Desk", "Working days", "Hours"].includes(name)
      ? p.getByRole("combobox", { name, exact: true })
      : p.getByLabel(name, { exact: true });
  assert.equal(await field("Address").isVisible(), false);
  await field("Working days").selectOption("Monday – Saturday");
  await field("Hours").selectOption("10:00 – 19:00");
  await field("Desk").selectOption("__other");
  await field("Custom · Desk").fill("HQ FRONT DESK");
  await shot("organization");
  await p.locator("summary").filter({ hasText: "Logo" }).click();
  const logo = p.locator("[data-logo]");
  const image = Buffer.alloc(5 * 1024 * 1024);
  readFileSync("mark.png").copy(image);
  await logo.setInputFiles({
    name: "large.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(image.length + 1),
  });
  await p.getByText("Choose a PNG or JPEG logo up to 5 MB.").waitFor();
  await logo.setInputFiles({
    name: "example.png",
    mimeType: "image/png",
    buffer: image,
  });
  await p.locator(".logoPreview").waitFor();
  await p.locator("summary").filter({ hasText: "Logo" }).click();
  await p.getByText("Contact and registration", { exact: true }).click();
  await field("Address").fill("Example Street");
  await p.getByText("Contact and registration", { exact: true }).click();
  await click("Continue");
  await click("Continue");
  for (const [label, value] of Object.entries({
    Username: "manager",
    Administrator: "Manager",
    Receptionist: "Jamie Lee",
    "Employee ID": "staff",
    PIN: "654321",
    Password: password,
    "Confirm password": password,
    "Repeat key": await p.locator("code").innerText(),
  })) {
    await p.getByLabel(label, { exact: true }).fill(value);
  }
  await field("Password").fill("short1");
  await field("Confirm password").fill("short1");
  await click("Continue");
  assert.equal(
    await field("Password").evaluate((el) => el === document.activeElement),
    true,
  );
  await field("Password").fill(password);
  await click("Continue");
  assert.equal(
    await field("Confirm password").evaluate(
      (el) => el === document.activeElement,
    ),
    true,
  );
  await field("Confirm password").fill(password);
  await field("PIN").fill("1234");
  await click("Continue");
  assert.equal(
    await field("PIN").evaluate((el) => el === document.activeElement),
    true,
  );
  await field("PIN").fill("654321");
  await click("Continue");
  await click("Complete setup");
  await p.getByText("Select receptionist").waitFor();
  await shot("login");
  await p.locator("input[type=password]").fill("654321");
  await click("Unlock and start shift");
  await click("Start break");
  await click("Resume shift");
  await click("Check in Visitor");
  await p.getByLabel("Visitor name").fill("Sample Visitor");
  await panel
    .getByLabel("Who are they meeting? (optional)", { exact: true })
    .selectOption("Senior management");
  await panel
    .locator("[data-field=Purpose]")
    .selectOption("Work-related visit");
  await p.locator(".toast").waitFor({ state: "hidden" });
  await shot("work-visit");
  await panel.locator("summary").filter({ hasText: "More details" }).click();
  await panel.locator("[data-field=Notes]").fill("Sample note");
  await click("Save");
  await p.getByText("Sample Visitor").first().waitFor();
  const visit = (await request({ op: "state" })).rows.find(
    (r) => r.kind === "Visits" && r.data.Name === "Sample Visitor",
  );
  assert.equal(visit.data.Purpose, "Work-related visit");
  assert.equal(visit.data.Assigned, "Senior management");
  assert.equal(visit.data.Notes, "Sample note");
  await click("Checked out");
  await p
    .locator(".pill")
    .getByText("Checked out")
    .first()
    .waitFor({ timeout: 1000 })
    .catch(() => {});
  assert.equal(
    (await request({ op: "state" })).rows.find((r) => r.kind === "Visits").data
      .Status,
    "Checked out",
  );
  await click("Lock");
  await p.getByText("Select receptionist").waitFor();
  assert.equal((await request({ op: "state" })).user, undefined);
  await click("Administrator");
  await p.getByLabel("Username").fill("manager");
  await p.locator("input[type=password]").fill(password);
  await click("Unlock and start shift");
  await p.getByText("Reception overview").waitFor();
  await p.locator(".registers button").first().click();
  pdfMessage = "";
  await click("PDF");
  for (let i = 0; i < 100 && !pdfMessage.startsWith("Saved "); i++)
    await sleep(100);
  assert.ok(pdfMessage.startsWith("Saved "), pdfMessage);
  console.log("Branded PDF", pdfMessage);
  await p.locator('button[title="Administration"]').click();
  await click("Maintenance");
  await p.getByText("Record maintenance").waitFor();
  await click("Backups");
  await p.getByText("Encrypted snapshots").waitFor();
  const cfg = (await request({ op: "state" })).cfg;
  assert.equal(cfg.Desk, "HQ FRONT DESK");
  assert.equal(cfg.Address, "Example Street");
  assert.equal(cfg.Hours, "10:00 – 19:00");
  assert.equal(cfg["Working days"], "Monday – Saturday");
  for (let i = 0; i < 11; i++) {
    const c = { ...defaults(i), Organization: cfg.Organization };
    const next = await request({ op: "configure", cfg: c });
    assert.deepEqual(next.cfg.modules, c.modules);
    assert.ok(next.rows.some((r) => r.data.Name === "Sample Visitor"));
  }
  const all = { ...defaults(2, true), Organization: cfg.Organization };
  await request({ op: "configure", cfg: all });
  let bill;
  for (const kind of modules
    .filter((k) => k !== "Payments")
    .concat("Payments")) {
    const data = {
      Name: "QA " + kind,
      Status: schema[kind][1].split(",")[0],
      Phone: "5550101",
    };
    if (kind === "Appointments" || kind === "Bookings")
      Object.assign(data, {
        Assigned: "Resource",
        Start: "2026-12-23T10:00",
        End: "2026-12-23T11:00",
      });
    if (kind === "Bills")
      Object.assign(data, {
        Quantity: "1",
        Price: "25.00",
        Discount: "0",
        "Tax %": "0",
      });
    if (kind === "Cash") data.Opening = "100";
    if (kind === "Payments")
      Object.assign(data, {
        "Bill ID": String(bill),
        Amount: "10",
        Method: "Cash",
      });
    const r = (await request({ op: "save", kind, data })).rows[0];
    assert.equal(r.kind, kind);
    if (kind === "Bills") bill = r.id;
    if (kind === "Bookings" || kind === "Appointments")
      await assert.rejects(request({ op: "save", kind, data }), /conflict/);
    if (!["Cash", "Bills", "Payments"].includes(kind)) {
      const changed = await request({
        op: "save",
        kind,
        id: r.id,
        data: { ...data, Notes: "Edited" },
      });
      assert.equal(
        changed.rows.find((x) => x.id === r.id).data.Notes,
        "Edited",
      );
      const removed = await request({ op: "delete", kind, id: r.id });
      assert.equal(removed.rows.find((x) => x.id === r.id).deleted, 1);
      const restored = await request({ op: "restore", kind, id: r.id });
      assert.equal(restored.rows.find((x) => x.id === r.id).deleted, 0);
    } else {
      await assert.rejects(request({ op: "delete", kind, id: r.id }), /denied/);
    }
  }
  console.log(
    "Verified all 11 profile selections, all " +
      modules.length +
      " registers and protected deletion",
  );
  await p.reload();
  await p.getByText("Reception overview").waitFor();
  const registers = p
    .locator(".registers button")
    .filter({ hasNotText: /Shifts/ });
  assert.equal(await registers.count(), modules.length);
  for (let index = 0; index < modules.length; index++) {
    await registers.nth(index).click();
    await click("New");
    const name = panel.locator("[data-field=Name]");
    await name.waitFor({ timeout: 3000 });
    await click("Save");
    await panel.locator(".field-error").first().waitFor({ timeout: 3000 });
    assert.equal(
      await name.evaluate((e) => e === document.activeElement),
      true,
    );
    await name.fill("Fictional test");
    if (await panel.locator("[data-field=End]").count()) {
      const host = panel.locator("[data-field=Assigned]");
      await host.selectOption({ index: 1 });
      await panel.locator("[data-field=Start]").fill("2026-12-23T11:00");
      await panel.locator("[data-field=End]").fill("2026-12-23T10:00");
      await click("Save");
      await panel
        .getByText("End must be after start.")
        .waitFor({ timeout: 2000 });
    }
    if (await panel.locator("[data-field=Quantity]").count()) {
      await panel.locator("[data-field=Price]").fill("100");
      await panel.locator("[data-field=Quantity]").fill("0");
      await click("Save");
      await panel
        .getByText("Enter a quantity from 1 to 10,000.")
        .waitFor({ timeout: 2000 });
    }
    await panel.getByRole("button", { name: "✕", exact: true }).click();
    await panel.waitFor({ state: "hidden", timeout: 3000 });
  }
  console.log("Verified all register entry panels and inline errors");
  await p.getByTitle("Reports").click();
  await p.getByText("Group by", { exact: false }).first().waitFor();
  await shot("reports");
  await p.getByLabel("Preferences").click();
  await p.getByLabel("High contrast").check();
  await p.getByRole("combobox", { name: /Scale/ }).selectOption("110");
  await p.getByRole("combobox", { name: /Scale/ }).selectOption("100");
  await p.getByLabel("High contrast").uncheck();
  await p.getByLabel("Preferences").click();

  await request({ op: "lock" });
  assert.deepEqual(errors, []);
  console.log("Desktop smoke passed", dir);
} catch (e) {
  console.error(e.message);
  if (p) console.error((await p.locator("body").innerText()).slice(0, 450));
  process.exitCode = 1;
} finally {
  await browser?.close();
  app.kill();
}
