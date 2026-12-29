import { useEffect, useRef, useState } from "react";

const KEY = "dogear-ai-ok";
const agreed = () => {
  try {
    return localStorage.getItem(KEY) === "yes";
  } catch {
    return false;
  }
};

/**
 * Asks once, before any writing leaves for the AI. `ask(run)` runs straight away if this browser has
 * already said yes, and otherwise shows <AiAsk/> and waits. The model is DEFAULT_MODEL in
 * shared/recommend-core.mjs: if its company changes, change the words here and rename KEY.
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
      <h2 id="ai-ask">Send your writing to Google's AI?</h2>
      <p>
        Dogear uses Google's Gemini to read it, and sends it through Vercel. Dogear asks them not to
        train on it and doesn't keep a copy.{" "}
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
