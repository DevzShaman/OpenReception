import { tr } from "./translations";
import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
export function Lobby() {
  const [ids, set] = useState<number[] | null>(null);
  useEffect(() => {
    let live = true;
    async function refresh() {
      try {
        const list = await invoke<number[]>("lobby", { action: "list" });
        if (live) set(list);
      } catch {
        set(null);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 2000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <div className="app">
      <header>
        <strong>OpenReception</strong>
        <button
          className="push"
          onClick={() => invoke("lobby", { action: "fullscreen" })}
        >
          {tr("Toggle full screen")}{" "}
        </button>
      </header>
      <main className="lobby">
        <h2>
          {ids === null
            ? tr("Display paused")
            : ids.length
              ? tr("Now serving")
              : tr("Please wait for your token")}
        </h2>
        {ids?.map((n) => (
          <h1 key={n}>T-{String(n).padStart(4, "0")}</h1>
        ))}
      </main>
    </div>
  );
}
