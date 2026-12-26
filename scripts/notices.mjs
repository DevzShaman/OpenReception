import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const crates = JSON.parse(
  execFileSync(
    "cargo",
    [
      "metadata",
      "--locked",
      "--offline",
      "--filter-platform",
      "x86_64-pc-windows-msvc",
      "--format-version",
      "1",
    ],
    { cwd: "src-tauri", maxBuffer: 50000000 },
  ),
).packages;
const pkg = JSON.parse(fs.readFileSync("package-lock.json")).packages;
const licenses = new Map();
let body =
  "# Third-party notices\n\nIncludes build tools. License identifiers are taken from package manifests. Review before distribution.\n\n";
function entry(dir, name, license) {
  body += "- " + name + " — " + (license || "Check upstream") + "\n";
  for (const file of fs
    .readdirSync(dir)
    .filter((f) => /^(license|notice|copying|ofl)([.-].*)?$/i.test(f))) {
    const src = path.join(dir, file);
    if (fs.statSync(src).isFile()) {
      const t = fs.readFileSync(src, "utf8").trim();
      if (!licenses.has(t)) licenses.set(t, []);
      licenses.get(t).push(name);
    }
  }
}
for (const c of crates)
  if (c.source) {
    const dir = path.dirname(c.manifest_path);
    entry(dir, c.name + " " + c.version, c.license);
    if (c.name === "sqlcipher-src")
      entry(path.join(dir, "sqlcipher"), "SQLCipher", "BSD style");
    if (c.name === "openssl-src")
      entry(path.join(dir, "openssl"), "OpenSSL", "Apache-2.0");
  }
for (const [dir, p] of Object.entries(pkg))
  if (dir && !p.dev && fs.existsSync(dir))
    entry(dir, dir.split("node_modules/").pop() + " " + p.version, p.license);
for (const [text, names] of licenses)
  body += "\n## " + names.join(", ") + "\n\n~~~\n" + text + "\n~~~\n";
fs.writeFileSync("THIRD_PARTY.md", body);
