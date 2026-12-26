# OpenReception 0.2.4 desk guide

This Windows evaluation build is unsigned. Use fictional information only. For a new desk, choose a language, review the license draft, choose an industry and check the recommended modules. Choose Custom to type a desk name or schedule. Expand optional sections to add details. On Accounts, use at least 12 characters with a letter and number for the administrator password and 6–12 digits for each receptionist PIN. Give every employee a different ID. Add receptionists on the Accounts step. Store the administrator recovery key offline, separate from the computer. Confirm your hours using 09:00 – 18:00 notation. Enter holidays as comma-separated YYYY-MM-DD dates. Set a local snapshot interval or choose manual backups.

## Access and shifts

Sign in using your own PIN or administrator username and password. Start break and Resume shift track nonworking time. Lock before leaving the workstation. End shift records a handover and closes the shift. Signed-in staff can view shift notes. Do not include confidential details in notes. Change a forgotten PIN from Administration → Accounts. Use Recovery on the sign-in screen for administrator password reset.

The administrator can create a named permission group from an account's selected permissions. Save the account to assign it. An individual module override replaces inherited permissions for that module. Authorized staff need view plus the relevant action. The sensitive grant controls confidential documents, approve controls restrictions and refund enables payment refunds. Administrator access is needed for full payment reversals. Review grants before use.

## Desk operations

Use F1 for the dashboard and Ctrl+K for global search. Select a record name for details. Use the sliders beside the theme control for interface size, contrast, table density, reminders and search shortcut. A taskbar alert can request attention for newly overdue items while the session is open. The app cannot deliver reminders when closed.

Use Check in to record a visit. Reuse suggestions only after confirming the person's identity. Review a restriction match manually. Photograph only with consent. Attachments are limited to 3 MB. Select rows for bulk checkout. In appointments, enter the resource consistently to detect conflicts. Use the buttons in an appointment to create a related visit or token. Linked tokens update the appointment. Scheduling is administrative only. Staff determine priority.

Select a counter on the dashboard and use Call next. Waiting time estimates require completed tokens with call timestamps. Lobby display opens a separate movable window with token numbers only. Place it on an audience-facing screen before maximizing it. Locking pauses the display. Never expose the operator screen.

## Payments

Record payments already collected externally. If the Cash module is enabled, create an opening cash drawer first. On a bill, enter service, quantity, price, discount and percentage tax. Add service supports up to 30 lines. Record payment uses the numeric bill ID. Amounts labeled minor are hundredths. Use Refund with a reason for a partial refund, or Reverse payment for a compensating entry. Fully refund a bill before cancellation. Reopen the cash drawer record to reconcile using the counted amount, an explanation for discrepancies, and the handover recipient. Never use this evaluation build as a sole accounting ledger.

## Reports and files

Use Reports and select a module. Apply dates, status or text and group the results for review. CSV and XLSX export the filtered details. Download a CSV template, map incoming columns and check duplicates before importing. A rejected row rolls back the batch. PDF stores a plaintext document in the workspace Reports directory. Print opens WebView2's print dialog. Protect all exported documents. Print fields is a comma-separated list of stored field names. Leave it empty to include all fields except raw attachment contents.

## Configuration and maintenance

Administration → Industry changes recommendations. Check Modules before saving. Disabling a register retains its records. Extra fields support defaults, required values, conditions and archiving. Basic profile JSON does not include advanced field definitions. Maintenance can anonymize a selected record, purge a recycled entry, add a shift correction or reset a workspace. Use fictional workspaces to evaluate these actions. They cannot be undone in the recycle bin. Reset retains encrypted backups, existing export files and the local database key.

## Recovery

Local snapshots depend on desk.key and the original Windows identity. Select a trusted folder under Backups to use an external drive. Automatic schedules run while signed in. Backup on exit applies to normal window closure. Review failures and keep a separate copy of the workspace. Local restore creates a safety backup, replaces operational data and resets the backup destination to local.

For a different Windows profile or computer, create a transfer backup while signed in as administrator. Store its 64-character key separately. On an empty installation choose Recover from a transfer backup, enter the transfer key, select the .ordesk file and verify the organization. Enter the administrator password valid when the file was made. This writes a database protected by the destination Windows profile. Test recovery before retiring the original workstation. Transfer keys, account recovery keys and local workspace keys are distinct.



## Entering records

Start with the visible fields. Open More details for optional contact information and notes. Open Files and photos to attach a file or use a supported camera. Required fields stay visible. Choose Custom when a suggested value does not fit. Employee, service, room and bill lists use records visible to your account. When a field reports an error, correct it and save again. Scheduling and financial rules also run when saving.

Choose a language on the Welcome screen or use the language icon in the top bar. Search by language name or code. Gujarati, Tamil and Spanish include selected setup and everyday labels, with English fallback. For visits, leave the meeting field blank for general business or choose a person, role or Custom. Purpose describes the work. No administrator permission is implied by the host.

## Company stationery

Open Organization during setup or Administration. Expand Logo and choose a PNG or JPEG up to 5 MB. Open Print settings to set the header, footer and visible fields. Save changes. Each record starts a fresh page with the company name, supplied logo and contact details. Check the print preview before sharing personal information. The PDF export is unencrypted.
