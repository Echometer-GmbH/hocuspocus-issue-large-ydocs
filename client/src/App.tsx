import "./index.css";

import { useMemo, useState, type FormEvent } from "react";
import { CollaborativeEditor } from "./CollaborativeEditor";

type ExtendedWindow = Window & {
  __HOCUSPOCUS_URL__?: string;
  __HOCUSPOCUS_PORT__?: string;
};

const resolveEndpoint = () => {
  if (typeof window === "undefined") {
    return "ws://localhost:1234";
  }

  const extendedWindow = window as ExtendedWindow;

  if (extendedWindow.__HOCUSPOCUS_URL__) {
    return extendedWindow.__HOCUSPOCUS_URL__;
  }

  const url = new URL(window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.port = extendedWindow.__HOCUSPOCUS_PORT__ ?? "1234";
  url.pathname = "";
  url.search = "";
  url.hash = "";
  return url.toString();
};

export function App() {
  const [docIdInput, setDocIdInput] = useState("demo-doc");
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const endpoint = useMemo(resolveEndpoint, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = docIdInput.trim();
    if (!trimmed) {
      return;
    }
    setActiveDocId(trimmed);
  };

  const handleLeave = () => {
    setActiveDocId(null);
  };

  return (
    <div className="max-w-3xl w-full mx-auto p-8 flex flex-col gap-6 bg-black/40 rounded-2xl border border-white/10 shadow-xl">
      <header className="flex flex-col gap-2 text-left">
        <h1 className="text-3xl font-semibold">Hocuspocus Playground</h1>
        <p className="text-white/70 text-sm leading-relaxed">
          Choose a document id, hit start, and then open this page in another tab with the same id to experience shared editing backed by a local
          Hocuspocus server. Use the bulk generator button to flood the doc with thousands of updates and watch the persisted state grow.
        </p>
      </header>

      <form className="flex flex-col gap-4 sm:flex-row sm:items-end" onSubmit={handleSubmit}>
        <label className="flex-1 flex flex-col gap-2 text-sm text-white/80">
          <span>Document ID</span>
          <input
            value={docIdInput}
            onChange={event => setDocIdInput(event.target.value)}
            disabled={activeDocId !== null}
            placeholder="Enter a document id"
            className="px-3 py-2 rounded-lg border border-white/15 bg-black/60 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </label>
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={activeDocId !== null || docIdInput.trim() === ""}
            className="px-4 py-2 rounded-lg bg-emerald-500 text-black font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Start
          </button>
          {activeDocId && (
            <button
              type="button"
              onClick={handleLeave}
              className="px-4 py-2 rounded-lg border border-white/20 text-white font-semibold hover:bg-white/10 transition-colors"
            >
              Leave
            </button>
          )}
        </div>
      </form>

      <div className="text-sm text-white/60">
        Connecting through <code className="bg-white/10 px-1.5 py-0.5 rounded">{endpoint}</code>
      </div>

      {activeDocId ? (
        <CollaborativeEditor docId={activeDocId} endpoint={endpoint} />
      ) : (
        <div className="rounded-xl border border-dashed border-white/20 p-6 text-center text-white/60">
          Enter a document id above and press start to create or join a collaborative document.
        </div>
      )}
    </div>
  );
}

export default App;
