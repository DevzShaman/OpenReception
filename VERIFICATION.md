# OpenReception 0.2.4 evaluation

The desktop test accepted a PNG padded to 5,242,880 bytes and rejected a file one byte larger. An exported visit PDF contained the company image, name, address, record ID, meeting contact and purpose. The rendered page was visually inspected. A separate two-record PDF produced two pages. Physical printers and clean-system deployments remain unverified. The Windows application is unsigned. Use fictional records only.
# OpenReception 0.2.3 evaluation

Eight Rust and four model tests passed. Desktop automation exercised language search, Hindi, Marathi, Gujarati, Tamil and Spanish selection, unassigned check-in and a work visit to senior management. Register and permission coverage follows the 0.2.2 checks below. Existing receptionist and admin role labels are handled at display time. Stored records are unchanged. Gujarati, Tamil and Spanish are partial. Keep using fictional data. Windows packages remain unsigned.

# OpenReception 0.2.2 evaluation

Use fictional records only. The Windows application remains unsigned. Deployment and legal review gates below still apply.

Local checks passed for eight Rust tests, three model tests, Rust formatting, Clippy and the Windows desktop workflow. The desktop test opened all 20 editable register panels and verified the missing-name error and focus. It checked invalid appointment and booking times, invalid bill quantity, a mistyped email, optional notes and preset and custom entries. All 11 profiles were selected. The native command tests exercise additional record operations. This evidence does not cover every validation path, every device or installation on clean Windows systems. Shifts are managed through sign-in and shift actions.

The extracted portable edition passed the desktop test. Both installer payloads matched the application except for the expected Tauri package markers. Both included the same Microsoft-signed offline runtime. MSI validation used administrative extraction. No clean-machine installation or signing is claimed for this build.

The reports below refer to earlier builds.

# OpenReception 0.2.1 setup update

Eight Rust tests and three Node tests passed. The Windows desktop test verified that short passwords, mismatched confirmations and short PINs focus the affected field before Review. It verified persisted custom desk text, working days, hours and contact details after login. Windows packages remain unsigned. The previous installer lifecycle results below apply to 0.2.0.
# OpenReception 0.2.0 Windows x64 verification

**Hold deployment.** Use fictional records only. The packages are unsigned. Nothing has been published. The prior 0.1.0 release remains separate.

## Evidence on the development workstation

- TypeScript, Vite, release compilation, Rust formatting and Clippy passed. Vite reported module directive warnings. Seven Rust tests and three Node tests passed. npm production audit found no advisories. The local Rust advisory scan after dependency updates flagged three unmaintained transitive packages. This does not establish independent security assurance.
- Native desktop automation drove setup, demo, login, check-in, checkout, reports, preferences, breaks and administration. It checked language changes with a saved patient, the isolated lobby and lock behavior. Native command tests exercised all 11 profile selections and 20 registers, including protected deletion. Coverage varies by register. See scripts/smoke.mjs. Screenshots use fictional records.
- SQLCipher checks covered encrypted headers, incorrect keys, damaged input, snapshot rollback and independent transfer keys. Negative cases produce expected database diagnostics. A copied 0.1.0 test workspace retained its login, organization and checked-out visit after upgrade, with a pre-v2 safety copy. Transfer tests used separate keys on the same host.
- Native tests also exercised linked queue updates, access overrides, shift correction, reset, cash reconciliation, scheduling conflicts, billing and refunds. In one synthetic release test 10,000 rows inserted in one statement took 106 ms and state assembly took 92 ms for 2,187,018 bytes. This excludes UI rendering and individual entry costs.
- A generated PDF contained both fictional patient names. An XLSX passed ZIP integrity and contained Devanagari and literal formula-like text without worksheet formulas. CSV escaped the same input.
- The current-user EXE installer installed 0.1.0 then upgraded to 0.2.0 in a temporary location. The installed executable matched the NSIS payload. Uninstall removed the executable and uninstall registration while preserving a test marker in app data. Windows retained the last install path. MSI verification is restricted to administrative extraction on this host.
- The Stitch palette, numbered setup, sidebar and keypad remain. A scrollable register list and shared editor fit smaller screens and many modules. Handover requires authentication. Native window controls replace simulated chrome.

## Open work before deployment

| Area | Remaining work |
|---|---|
| Data and privacy | Complete field-level restrictions, audit change details, retention automation, record normalization and database-side search and paging. Verify recovery on another Windows identity and machine, disk exhaustion, concurrent changes and forced shutdown. |
| Workflows | Expand recurring schedules, resource availability, restriction overrides, signature capture, keyboard customization and specialized register workflows. Finish shift planning and missed-shift handling, background reminders, form versioning and advanced choice fields, Excel import, custom receipt and QR layouts, advanced grouped exports and accounting review. Payments record external transactions. |
| Interface | Finish Hindi and Marathi for remaining statuses, calendar text, dialogs and errors. Verify accessibility with assistive technology, real DPI changes, camera and printer hardware. |
| Distribution | Test clean Windows 10 and 11 installations, MSI upgrade and removal with elevation, offline runtime bootstrap, CI and rollback. No clean VM or elevated MSI test environment was available. Supply trusted signing credentials, an authorized repository and release approval. Review license, notices and reference redistribution rights before sharing. |

See INSTALLATION.md and USER_GUIDE.md for operation, BUILD.md for reproduction and RELEASE.md for publication controls. Compare release/0.2.0 files with SHA256SUMS.txt. The manifest is unsigned.





