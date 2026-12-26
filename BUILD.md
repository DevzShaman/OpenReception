# Build on Windows x64

Install Node 24, stable Rust MSVC, Visual Studio 2022 C++ Build Tools with Windows SDK, Strawberry Perl (native Windows perl.exe first on PATH), Git and WebView2. Use PowerShell 7. Use an MSVC-compatible Windows build environment. Git Bash Perl is insufficient for this OpenSSL build. Dependency downloads and Tauri's initial installer tools require network access.

```powershell
npm.cmd ci
npm.cmd run build
node --test src/model.test.mjs
Push-Location src-tauri
cargo test --locked --release
Pop-Location
node scripts/notices.mjs
npm.cmd run tauri -- build
node scripts/smoke.mjs
pwsh -File scripts/package.ps1
pwsh -File scripts/verify.ps1
```

Close other instances before desktop tests. Create an empty qa directory if absent and run `node scripts/smoke.mjs`. The test starts an isolated portable instance with local WebView debugging, creates fictional records and saves screenshots. Do not enable this debugging flag on real workspaces. Test directories under qa are ignored by Git.

Expected outputs live under src-tauri/target/release, bundle/nsis and bundle/msi. The packaging script collects copies in release. If the installer tool download fails, check network access to GitHub and retry. Never disable verification to install a tool.


