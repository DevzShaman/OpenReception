import { tr } from "./translations";
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useDesk } from "./ui";
export function Transfer({ incoming = false }: { incoming?: boolean }) {
  const { s } = useDesk();
  const [key, secret] = useState(""),
    [org, preview] = useState(""),
    [busy, wait] = useState(false),
    [error, note] = useState("");
  return (
    <details>
      <summary>
        {incoming
          ? tr("Recover from a transfer backup")
          : tr("Create a transfer backup")}
      </summary>
      <p>
        {tr(
          "Use a trusted drive. Store the 64-character key separately from the encrypted file. Recovery needs both and the administrator password from the time of backup. Ordinary local snapshots use a different key.",
        )}{" "}
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const password = new FormData(e.currentTarget).get("password");
          wait(true);
          note("");
          try {
            const r = await invoke<{
              transfer?: string;
              organization?: string;
              cancel?: boolean;
              people?: unknown[];
            }>("request", {
              p: {
                op: incoming
                  ? org
                    ? "transferImport"
                    : "transferInspect"
                  : "transferCreate",
                key,
                password,
              },
            });
            if (r.cancel) return;
            if (r.transfer) {
              secret(r.transfer);
              return;
            }
            if (r.organization) {
              preview(r.organization);
              return;
            }
            location.reload();
          } catch (err) {
            note(String(err));
            preview("");
          } finally {
            wait(false);
          }
        }}
      >
        {incoming ? (
          <label>
            {tr("Transfer key")}{" "}
            <input
              required
              autoComplete="off"
              type="password"
              pattern="[0-9a-fA-F]{64}"
              title="Enter the complete 64-character transfer key"
              readOnly={!!org}
              value={key}
              onChange={(e) => secret(e.target.value.trim())}
            />
          </label>
        ) : key ? (
          <article>
            {tr("Record this key now. It will not be shown again.")}{" "}
            <p>
              <code>{key}</code>
            </p>
            <button type="button" onClick={() => secret("")}>
              {tr("I stored the key separately")}{" "}
            </button>
          </article>
        ) : null}
        {org && (
          <article>
            {tr("Import")} {org} into this empty workspace?
            <button
              type="button"
              onClick={() => {
                preview("");
                secret("");
              }}
            >
              {tr("Cancel")}{" "}
            </button>
          </article>
        )}
        {(org || (!incoming && !key)) && (
          <label>
            {tr("Administrator password")}{" "}
            <input
              required
              type="password"
              autoComplete="off"
              name="password"
            />
          </label>
        )}
        {(incoming || !key) && (
          <button disabled={busy || s.demo} className="primary">
            {busy
              ? tr("Working…")
              : incoming
                ? org
                  ? tr("Restore workspace")
                  : tr("Select and verify backup")
                : tr("Create encrypted transfer file")}
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
