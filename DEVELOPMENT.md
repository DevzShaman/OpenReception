# Development

Follow BUILD.md. Rebuild the frontend after edits. For a desktop iteration use npm run tauri -- build --no-bundle. Verify changes with the release-profile tests and scripts/smoke.mjs. Extend the register schema in src/model.ts and enforce any sensitive invariants in Rust. Never rely on hiding a frontend button for authorization.
