// Run with `npm run scout`. Dumps raw trends + ranked picks to ./out without
// writing posts or generating images. Useful for sanity-checking sources.

import { scoutTrends } from "../trends/scout.js";
import { rankTrends } from "../ranker.js";
import { config } from "../lib/config.js";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

async function main(): Promise<void> {
  await mkdir("out", { recursive: true });
  const raw = await scoutTrends();
  await writeFile(path.join("out", "raw-trends.json"), JSON.stringify(raw, null, 2));
  console.log(`[scout-only] ${raw.length} raw trends -> out/raw-trends.json`);

  const ranked = await rankTrends(raw, config.postsPerRun);
  await writeFile(path.join("out", "ranked-trends.json"), JSON.stringify(ranked, null, 2));
  console.log(`[scout-only] ${ranked.length} ranked picks -> out/ranked-trends.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
