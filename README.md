# OpenReception

Windows desktop receptionist software for a single office. This source-available 0.2.2 evaluation build is incomplete. Use fictional records only. No public downloads have been authorized. See [verification and open work](VERIFICATION.md).

![Reception dashboard in the running desktop application](screenshots/overview.png)

## Using the build

Start with [installation](INSTALLATION.md) and the [desk guide](USER_GUIDE.md). Local artifacts are in release/0.2.2 after packaging. Use a writable location and an x64 Windows workstation with WebView2. Windows 10 and 11 are targets, with no clean-system certification yet. The unsigned application may trigger SmartScreen.

OpenReception runs without a separate server. The Windows profile protects the SQLCipher workspace key. Keep the profile and key safe. PDF reports and spreadsheets are unencrypted. See [privacy](PRIVACY.md) and [security](SECURITY.md).

## Desk features

- Setup, administrator and PIN sign-in, lock, shift handover, module permissions and audit history.
- Registration and checkout, appointment and room calendars, queue counters, calls, parcels, document registers, contacts, enquiries, employees, departments, tasks, lost property, notes and restriction warnings.
- Optional services, bills, external payment records, refunds and cash register. This is not a tax, clinical or payment processing system.
- Profile settings, field editor, dashboard preferences, filters, CSV import, CSV/XLSX/PDF output, printing and encrypted snapshots.
- English interface with partial Hindi and Marathi translations. Fonts and icons are bundled. Explore demo uses an isolated in-memory database.

Profiles include clinics, hospitals, corporate offices, construction, real estate, legal offices, schools, warehouses, hotels, general businesses and custom settings.

![Industry selection](screenshots/industry.png)
![Sign-in](screenshots/login.png)
![Visitor register](screenshots/register.png)
![Dark mode](screenshots/dark.png)

## Source

Rust, Tauri 2, SQLCipher, React, TypeScript and Vite. See [build](BUILD.md), [architecture](ARCHITECTURE.md), [development](DEVELOPMENT.md), [contributing](CONTRIBUTING.md) and [release](RELEASE.md). The original Stitch export remains outside the shared source archive. Reference HTML is not executed by the product.

The [draft license](LICENSE) proposes free personal and internal business use with restrictions on resale. It needs owner approval and legal review. [Third-party notices](THIRD_PARTY.md) are generated from dependency metadata and local license files.

If the interface fails to open, confirm WebView2 is installed and check the Windows account and workspace permissions. Do not remove desk.key or overwrite a damaged database. Preserve the entire workspace before investigating recovery.

