# Release procedure

Keep this evaluation build private pending owner and legal approval, complete security review, feature completion and clean installation tests. No repository, certificate or update channel is configured. Never commit signing keys.

After authorization, create a GitHub repository, review git status and the staged diff for secrets, generated data and redistribution rights, then commit and push main. Enable branch protection, private vulnerability reporting and protected version tags. Update version fields in package.json, package-lock.json, src-tauri/Cargo.toml, Cargo.lock, tauri.conf.json and the footer. Tag the approved commit with a signed vMAJOR.MINOR.PATCH tag. Push the tag to run the Windows workflow. Inspect logs and download its artifacts. No workflow publishes automatically.

Configure Windows signing through a controlled signing service before bundling. Verify Authenticode, timestamp and checksums after signing. Create a draft GitHub release from the tag, upload installers, portable archive, notices and signed SHA-256 manifest, and document migration and rollback. Publish only after authorization.

For manual upgrades, obtain the verified package from the approved repository. Compare the hash with an independently trusted signed manifest and verify the publisher. Back up first, close the desk, install and confirm account and record continuity. If verification fails do not install. Until signing and the repository are established, no verified update channel exists.


For 0.2.4 test both bundled offline installers and the separate portable archive. Regenerate checksums after any signing changes. Rehearse rollback using a copy of the pre-upgrade workspace and its original Windows identity.
