// Offline: prints both baselines the model has to beat. No API key needed.
//   node eval/baselines.mjs
import { readFileSync } from "node:fs";
import { keywordBaseline, keywordPicks, randomBaseline, themeHit } from "./metrics.mjs";

const samples = JSON.parse(readFileSync(new URL("./samples.json", import.meta.url)));
const rnd = randomBaseline(samples);
const kw = keywordBaseline(samples);
console.log(`Normal samples: ${kw.n}`);
console.log(`Random picks     theme hit ${rnd.themeHitPct}%  coverage ${rnd.themeCoveragePct}%`);
console.log(`Keyword overlap  theme hit ${kw.themeHitPct}%  coverage ${kw.themeCoveragePct}%`);
if (process.argv.includes("--misses")) {
  for (const s of samples.filter((x) => x.kind === "normal")) {
    const picks = keywordPicks(s.text);
    if (!themeHit(picks, s.intended_themes)) console.log(`  miss ${s.id}: wanted ${s.intended_themes.join(", ")} → ${picks.join(", ")}`);
  }
}
