import { useEffect, useRef, useState } from "react";

const KEY = "dogear-ai-ok-2";
const agreed = () => {
  try {
    return localStorage.getItem(KEY) === "yes";
  } catch {
    return false;
  }
};

/**
 * Asks once, before any writing leaves for the AI. `ask(run)` runs straight away if this browser has
 * already said yes, and otherwise shows <AiAsk/> and waits. The models are DEFAULT_MODEL in
 * shared/recommend-core.mjs and CLOSE_MODEL in shared/close-read.mjs: if either one's company
 * changes, change the words here and on the privacy page, and rename KEY so everyone is asked again.
 */
export function useAiAsk() {
  const [waiting, setWaiting] = useState<(() => void) | null>(null);
  // Remembered here too, for browsers that don't allow storage.
  const [said, setSaid] = useState(false);
  return {
    ask: (run: () => void) => (said || agreed() ? run() : setWaiting(() => run)),
    waiting: waiting !== null,
    yes: () => {
      try {
        localStorage.setItem(KEY, "yes");
      } catch {
        /* it asks again on the next visit */
      }
      setSaid(true);
      setWaiting(null);
      waiting?.();
    },
    no: () => setWaiting(null),
  };
}

export function AiAsk({ asking, no }: { asking: ReturnType<typeof useAiAsk>; no: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (asking.waiting) box.current?.focus();
  }, [asking.waiting]);
  if (!asking.waiting) return null;
  return (
    <div className="f-ans" role="group" aria-labelledby="ai-ask" tabIndex={-1} ref={box}>
      <h2 id="ai-ask">Send your writing to an AI?</h2>
      <p>
        Google's Gemini finds your themes and books. DeepSeek, an open model run by other companies,
        writes the close reading. Dogear sends your writing through Vercel, only to companies that
        agree not to train on it. They may keep a copy for a while, but dogear doesn't.{" "}
        <a className="underline" href="/privacy">
          How dogear handles your writing
        </a>
      </p>
      <div className="f-row">
        <button type="button" className="f-btn" onClick={asking.yes}>
          Yes, send it
        </button>
        <button type="button" className="f-btn f-q" onClick={asking.no}>
          {no}
        </button>
      </div>
    </div>
  );
}
