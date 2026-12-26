# Architecture

Tauri hosts a bundled Vite and React frontend. src/model.ts defines industry defaults and form metadata. src/ui.tsx implements setup and login. desk.tsx renders filtered tables and the dashboard. editor.tsx renders record forms.

src-tauri/src/main.rs handles IPC and serializes commands through a mutex. Rust holds the session and switches between the real connection and a separate in-memory demonstration database. domain.rs validates amounts and schedule conflicts. storage.rs handles DPAPI, SQLCipher, integrity checks and transactional restoration. reports.rs generates CSV and Excel. schema.sql defines version 1 with relational owners and JSON record payloads.

v2.sql separates attachment content and indexes scheduling, shift and payment data. Upgrade creates a safety snapshot. transfer.rs handles independent encrypted transfers. The UI still filters and pages authorized records in memory, fetching attachments separately. Large registers can increase memory usage.

