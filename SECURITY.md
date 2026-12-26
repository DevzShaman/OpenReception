# Security

Pre-release software. Do not deploy for sensitive data. Report issues privately through GitHub private vulnerability reporting once enabled by the owner. Until then contact the repository owner directly. Do not submit personal records, keys, passwords, exports or databases in public issues.

The Rust command checks local sessions and permissions. Argon2id protects credentials. SQLCipher encrypts database pages. A Windows DPAPI-protected key file is required. Any process controlling the same Windows identity or a compromised administrator can undermine these controls. Use separate Windows profiles, restrict directory ACLs and lock Windows when away. This is not protection against a hostile local user with access to the same profile. No independent security review has taken place.


Transfer backups use an independent recovery code. Protect it separately from the encrypted file. Keep ordinary snapshots together with recoverable Windows profile access. Reports and exported documents are plaintext. The public window receives queue numbers and cannot call the main request handler.
