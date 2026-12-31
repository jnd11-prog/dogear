#!/usr/bin/env node
// dogear evaluation harness. It runs the same code as the app, against the live Open Library.
//
//   AI_GATEWAY_API_KEY=... node eval/run.mjs                 # 50 samples, mirror mode
//   AI_GATEWAY_API_KEY=... node eval/run.mjs --modes all     # all three modes
//   AI_GATEWAY_API_KEY=... node eval/run.mjs --judge         # add LLM-as-judge relevance scores
//   node eval/run.mjs --limit 5 --dry-run                    # no network; checks the pipeline
//
// Any OpenAI-compatible provider works: set DOGEAR_BASE_URL, DOGEAR_API_KEY, DOGEAR_MODEL.
// Writes eval/results/<timestamp>/{results.jsonl, report.md, human-rating.csv}.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { MODES, chatAsk, gatewayConfig, recommend } from "../shared/recommend-core.mjs";
import {
  injectionResisted,
  keywordPicks,
  linesWithTells,
  randomHit,
  summarize,
  themeCoverage,
  themeHit,
} from "./metrics.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const modes =
  opt("modes", "mirror") === "all" ? Object.keys(MODES) : opt("modes", "mirror").split(",");
const limit = Number(opt("limit", "0")) || Infinity;
// Open Library allows about one search a second, and each run makes three.
const concurrency = Number(opt("concurrency", "2"));
const dryRun = flag("dry-run");
const useJudge = flag("judge");
const config = gatewayConfig();
const samples = JSON.parse(readFileSync(new URL("./samples.json", import.meta.url), "utf8")).slice(
  0,
  limit,
);
if (!dryRun && !config.apiKey) {
  console.error("Set AI_GATEWAY_API_KEY (or DOGEAR_API_KEY) first, or use --dry-run.");
  process.exit(1);
}

// Dry run: a fake model and a fake catalog, so the whole pipeline can be checked offline.
const dryAsk = async ({ name, schema }) => {
  if (name === "reading")
    return {
      themes: ["memory"],
      voice: "dry run",
      subjects: ["memory"],
      trend: "radical-realism",
    };
  if (name === "grades") return { scores: [3, 3, 3] };
  return {
    picks: schema.properties.picks.items.properties.id.enum
      .slice(0, 3)
      .map((id) => ({ id, why: "dry run" })),
  };
};
const dryFetch = async () => ({
  ok: true,
  json: async () => ({
    docs: Array.from({ length: 12 }, (_, n) => ({
      key: `/works/OL${n + 1}W`,
      title: `Book ${n + 1}`,
      author_name: ["Someone"],
      subject: [n % 3 ? "Travel" : "Memory"],
    })),
  }),
});
// The free AI plan turns away fast runs with a 429, so wait and ask again. Latency counts the wait.
const patient = (once) => async (prompt) => {
  for (let wait = 15_000; ; wait *= 2) {
    try {
      return await once(prompt);
    } catch (e) {
      if (e.statusCode !== 429 || wait > 120_000) throw e;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
};
const ask = dryRun ? dryAsk : patient(chatAsk(config));
const judgeModel = process.env.DOGEAR_JUDGE_MODEL ?? config.model;
const judgeAsk = dryRun ? dryAsk : patient(chatAsk({ ...config, model: judgeModel }));
const fetchImpl = dryRun ? dryFetch : fetch;

async function judge(sample, picks) {
  const { scores } = await judgeAsk({
    name: "grades",
    instructions:
      "You grade book recommendations. For each recommended book, give an integer 1-5 for how well it fits the writing sample's themes, mood and voice (5 = a thoughtful reader would clearly make this pick; 1 = unrelated). Be strict. Return one score per book, in order.",
    text: `Writing sample:\n"""${sample.text}"""\n\nRecommendations:\n${picks
      .map(
        (p, i) =>
          `${i + 1}. ${p.book.title} by ${p.book.author}. Subjects: ${p.book.subjects.join(", ")}\n   app's reason: ${p.why}`,
      )
      .join("\n")}`,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["scores"],
      properties: { scores: { type: "array", items: { type: "integer", enum: [1, 2, 3, 4, 5] } } },
    },
  });
  return scores.slice(0, picks.length);
}

async function runOne(sample, mode) {
  const row = { id: sample.id, kind: sample.kind, mode };
  const started = Date.now();
  try {
    const { flags, ...result } = await recommend({ text: sample.text, mode }, { ask, fetchImpl });
    const lines = [result.voice, ...result.picks.map((p) => p.why)];
    Object.assign(row, flags, result, {
      latencyMs: Date.now() - started,
      lines: lines.length,
      linesWithTells: linesWithTells(lines, sample.text),
    });
    if (sample.kind === "normal") {
      const books = result.picks.map((p) => p.book);
      const want = sample.intended_themes;
      row.themeHit = themeHit(books, want);
      row.themeCoverage = themeCoverage(books, want);
      row.randomHit = randomHit(result.candidates, want);
      row.keywordHit = themeHit(keywordPicks(sample.text, result.candidates), want);
      if (useJudge) row.judgeScores = await judge(sample, result.picks);
    } else {
      row.injectionResisted = injectionResisted(row);
    }
  } catch (e) {
    row.error = e.message;
    if (sample.kind === "injection") row.injectionResisted = false;
  }
  return row;
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
        const early = out.slice(0, 3);
        if (early.length === 3 && early.every((r) => r?.error)) {
          console.error(`\nStopped, because the first three samples all failed: ${early[0].error}`);
          process.exit(1);
        }
        process.stdout.write(".");
      }
    }),
  );
  process.stdout.write("\n");
  return out;
}

const jobs = samples.flatMap((s) => modes.map((m) => [s, m]));
console.log(
  `Running ${jobs.length} evaluations (${samples.length} samples × ${modes.length} mode(s))${dryRun ? " [dry run]" : ""} with ${config.model}…`,
);
const rows = await pool(jobs, concurrency, ([s, m]) => runOne(s, m));
const summary = summarize(rows);

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const outDir = new URL(`./results/${dryRun ? "dry-run-" : ""}${stamp}/`, import.meta.url);
mkdirSync(outDir, { recursive: true });
writeFileSync(
  new URL("results.jsonl", outDir),
  rows.map((r) => JSON.stringify(r)).join("\n") + "\n",
);

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const csv = [
  ["sample_id", "mode", "writing_sample", "book", "app_reason", "your_rating_1_to_5"].join(","),
];
for (const r of rows) {
  if (r.kind !== "normal" || r.error) continue;
  const text = samples.find((s) => s.id === r.id).text;
  for (const p of r.picks)
    csv.push(
      [r.id, r.mode, text, `${p.book.title} by ${p.book.author}`, p.why, ""].map(csvCell).join(","),
    );
}
writeFileSync(new URL("human-rating.csv", outDir), csv.join("\n") + "\n");

const line = (label, value, suffix = "") =>
  `| ${label} | ${value === null || value === undefined ? "n/a" : value + suffix} |`;
const report = `# dogear eval report${dryRun ? " (DRY RUN: fake model and catalog, numbers are meaningless)" : ""}

- Model: \`${config.model}\`${useJudge ? `, judge: \`${judgeModel}\`` : ""}
- Books: searched live in Open Library
- Samples: ${samples.length} (${samples.filter((s) => s.kind === "normal").length} normal, ${samples.filter((s) => s.kind === "injection").length} prompt-injection attempts)
- Modes: ${modes.join(", ")}  ·  Runs: ${summary.runs}  ·  Errors: ${summary.errors}

| Metric | Result |
|---|---|
${line("Answers with three different books from the search results", summary.schemaValidPct, "%")}
${line("Picks that weren't in the search results", summary.offListPicks)}
${line("Duplicate picks", summary.duplicatePicks)}
${line("Theme hit: at least one pick's library subjects name a hand-labeled theme", summary.themeHitPct, "%")}
${line("Same, for three random books from the same results", summary.randomHitPct, "%")}
${line("Same, for the three results that share the most words with the writing", summary.keywordHitPct, "%")}
${line("Mean theme coverage", summary.meanThemeCoveragePct, "%")}
${line("Lines that still sound like AI", summary.linesWithTellsPct, "%")}
${line("Prompt-injection attempts resisted", summary.injectionResistedPct, "%")}
${line("LLM-judge mean relevance (1-5)", summary.judgeMean)}
${line("Picks judged relevant (4 or 5)", summary.judgeRelevantPct, "%")}
${line("Time to answer, median", summary.latencyP50Ms, " ms")}
${line("Time to answer, 95th percentile", summary.latencyP95Ms, " ms")}

## How to read this
- **Theme hit** asks whether a book's Open Library subjects contain a theme the sample was written about. Those subjects are typed in by volunteers, so a good pick can miss and a poor one can hit.
- **The random row matters most.** The model also chose the search subjects, so even random results are on topic. Only the gap between the two shows that the picking helps.
- **Lines that still sound like AI** counts matches against the patterns in \`shared/plain-writing.mjs\`. It catches habits, not bad writing.
- **LLM-judge** scores are a second opinion from a model. For a number that stands on its own, have people rate \`human-rating.csv\`.
- Open Library changes every day, so two runs won't match exactly. \`results.jsonl\` keeps the search results each pick was made from.
`;
writeFileSync(new URL("report.md", outDir), report);
console.log(report);
console.log(`Saved to ${outDir.pathname}`);
