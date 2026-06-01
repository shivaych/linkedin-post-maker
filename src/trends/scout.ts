import { fetchGoogleTrendsIndia } from "./googleTrends.js";
import { fetchHackerNewsTrends } from "./hackerNews.js";
import { fetchRssTrends } from "./rss.js";
import type { RawTrend } from "../lib/types.js";

// Reddit dropped 2026-05-28: Responsible Builder Policy made app creation friction,
// and RSS + HN already yield 60+ deduped trends per run.

export async function scoutTrends(): Promise<RawTrend[]> {
  const [gtrends, hn, rss] = await Promise.all([
    fetchGoogleTrendsIndia(),
    fetchHackerNewsTrends(),
    fetchRssTrends(),
  ]);

  const all = [...gtrends, ...hn, ...rss];

  const seen = new Set<string>();
  const deduped: RawTrend[] = [];
  for (const t of all) {
    const key = t.title.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(t);
  }

  console.log(
    `[scout] gtrends=${gtrends.length} hn=${hn.length} rss=${rss.length} total=${deduped.length}`
  );
  return deduped;
}
