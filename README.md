# OpenReception

Offline front desk software for Windows x64. Record a walk-in, find the person they came to meet, manage appointments and leave a handover for the next shift.

[Product tour](https://devzshaman.github.io/openreception-site/) · [Download 0.2.4](https://github.com/DevzShaman/OpenReception/releases/tag/v0.2.4) · [Desk guide](USER_GUIDE.md) · [Verification](VERIFICATION.md)

> **Evaluation release.** Use fictional records only. The packages are unsigned. The public tour uses sample data.

![Reception overview with a live queue and appointments](screenshots/overview.png)

## Try a shift in demo mode

Choose **Explore demo** on the welcome screen. Check in a visitor, call their number on the lobby display and review the visit in Reports. Try a shift handover to see what the next receptionist will inherit.

## Install on Windows

1. Expand **Assets** on the [release page](https://github.com/DevzShaman/OpenReception/releases/tag/v0.2.4). Download one of the packages below and [SHA256SUMS.txt](https://github.com/DevzShaman/OpenReception/releases/download/v0.2.4/SHA256SUMS.txt).
2. In PowerShell, open the download folder and run the command below. Compare the resulting hash with the line for your exact filename. Stop if the values differ. The checksum verifies file integrity. It cannot verify the publisher.
3. Close any running copy of OpenReception. Run the installer or extract the entire portable archive. Follow your organization's installation policies. Windows may show an unknown publisher warning.
4. Launch OpenReception. Choose **Explore demo** to try an isolated sample desk, or follow the setup instructions below.

| Package | Choose it for | WebView2 |
| --- | --- | --- |
| [Setup EXE](https://github.com/DevzShaman/OpenReception/releases/download/v0.2.4/OpenReception_0.2.4_x64-setup.exe) | A normal per-user installation or upgrade | Offline installer included |
| [MSI](https://github.com/DevzShaman/OpenReception/releases/download/v0.2.4/OpenReception_0.2.4_x64_en-US.msi) | IT-managed deployment with elevated access | Offline installer included |
| [Portable ZIP](https://github.com/DevzShaman/OpenReception/releases/download/v0.2.4/OpenReception-portable-0.2.4.zip) | Evaluation in a separate writable folder | Requires an installed runtime |

```powershell
Set-Location "$HOME\Downloads"
Get-FileHash -Algorithm SHA256 .\OpenReception_0.2.4_x64-setup.exe
```

Replace the filename for MSI or portable downloads. For portable use, keep portable.ini beside openreception.exe. The standalone executable alone uses the installed workspace location.

## Set up your desk

1. Choose **Choose language** on Welcome. Search in English or by native name. English, Hindi, Marathi, Gujarati, Tamil and Spanish are available. Translation coverage varies, with English fallback.
2. Pick an industry and enter your organization, desk, working days, hours and currency. Expand optional sections for contact information and branding.
3. Enable only the registers your staff use. Create the administrator with a password of at least 12 characters including a letter and a number. Give each receptionist a unique ID and a 6–12 digit PIN.
4. Store the recovery key separately, review the backup schedule and finish setup. Sign in with a receptionist PIN to begin a shift.

## Check in a visitor

Select **Check in Visitor**. Enter the name and choose a purpose. For a work visit, choose a saved employee, Senior management, Project manager or Custom. Leave the meeting field blank for a general enquiry. A host is the person being visited. The visitor does not need an administrator account.

![Work visit with a meeting contact and purpose](screenshots/work-visit.png)

## Brand your printed records

Open **Administration → Organization → Logo**. Upload a PNG or JPEG up to 5 MB. Under **Print settings**, choose the header, fields and footer, then save. Use **Print** for paper or **PDF** for a file in the workspace Reports folder. Each record starts on a new page. Review the output before sharing it. If a printer adds its own date or URL, disable headers and footers in the print dialog.

<details><summary>View a fictional sample print</summary>

![Company logo, name and address above a visit record](screenshots/letterhead.png)

</details>

## Upgrade, back up and recover

- Before updating, make a backup, close the app and use the same installer type and Windows account. Verify the organization, accounts and records after opening the new version.
- Installed data lives under %LOCALAPPDATA%\org.openreception.desktop. Portable data lives in Workspace beside the executable. Preserve the entire folder, including desk.key. Never extract a portable update over the only copy of your workspace.
- Local snapshots depend on the original Windows identity. For a different machine or user, create an encrypted transfer backup, keep its key separately and test recovery on an empty installation before retiring the old one.
- Exported spreadsheets, CSV and PDFs are plaintext. Restrict access to Reports. See [Privacy](PRIVACY.md) and [Security](SECURITY.md).

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Blank window | Check the WebView2 runtime and Windows folder permissions. |
| Setup appears after moving the app | Check the Windows account and portable.ini location before starting a new workspace. |
| Logo missing | Save Organization settings, verify the logo preview, then reopen the record. |
| Forgotten PIN | Ask the administrator to update that employee's PIN under Accounts. |

## Build and maintain

The desktop app uses React, TypeScript, Tauri 2, Rust and SQLCipher. Follow [Build on Windows](BUILD.md) for prerequisites, locked dependencies, tests and packaging. See [Architecture](ARCHITECTURE.md), [Contributing](CONTRIBUTING.md), [Release process](RELEASE.md) and [Changes](CHANGELOG.md).

Review the [draft license](LICENSE) and [third-party notices](THIRD_PARTY.md) before redistribution. Legal review and trusted signing remain open.
