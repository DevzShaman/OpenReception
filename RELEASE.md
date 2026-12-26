# Windows releases

[GitHub Releases](https://github.com/DevzShaman/OpenReception/releases) hosts unsigned evaluation builds. Use fictional data only. Production readiness still requires security and license review, trusted signing and clean installation tests.

1. Update the version in package.json, package-lock.json, src-tauri/Cargo.toml, Cargo.lock, tauri.conf.json and the footer. Update CHANGELOG.md and the download links in README.md and the product tour.
2. Review the diff, history and package contents for credentials, local workspaces, personal data and redistribution rights. Never commit signing keys.
3. Run the [Windows build](BUILD.md). Check the Windows evaluation build workflow on the exact release commit, including the smoke tests and packaging verification. Tag the commit with vMAJOR.MINOR.PATCH. The workflow uploads artifacts for manual review.
4. Test the EXE, MSI and portable ZIP on clean Windows profiles. Test upgrade and rollback with a copy of the pre-upgrade workspace and the original Windows identity.
5. Create a draft release. Include the installers, executable, portable and source archives, notices and SHA256SUMS.txt. Verify every digest after upload. Document changes, known limits, backup and rollback steps. Mark evaluation builds as prereleases.
6. Check public download links and the [product tour](https://devzshaman.github.io/openreception-site/) after publication.

For production releases, use signed tags, timestamped Authenticode signatures and a signed checksum manifest. Regenerate hashes after signing. A checksum alone does not identify the publisher.
