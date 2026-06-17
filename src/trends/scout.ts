import { fetchGoogleTrendsIndia } from "./googleTrends.js";
import { fetchHackerNewsTrends } from "./hackerNews.js";
import { fetchRssTrends } from "./rss.js";
import type { RawTrend, TrendCategory } from "../lib/types.js";

// Reddit dropped 2026-05-28: Responsible Builder Policy made app creation friction,
// and RSS + HN already yield 60+ deduped trends per run.

// Cap per category so no single topic (historically cricket + tech/AI) floods
// the menu the ranker sees. The ranker can only pick from a balanced pool.
const PER_CATEGORY_CAP: Partial<Record<TrendCategory, number>> = {
  sports: 5,
  tech: 6,
};
const DEFAULT_CAP = 10;

function categoryOf(t: RawTrend): TrendCategory {
  if (t.category) return t.category;
  if (t.source === "hackerNews") return "tech";
  if (t.source === "googleTrends") return "search";
  return "top-news";
}

export async function scoutTrends(): Promise<RawTrend[]> {
  const [gtrends, hn, rss] = await Promise.all([
    fetchGoogleTrendsIndia(),
    fetchHackerNewsTrends(),
    fetchRssTrends(),
  ]);

  const all = [...gtrends, ...hn, ...rss];

  const seen = new Set<string>();
  const perCategory = new Map<TrendCategory, number>();
  const deduped: RawTrend[] = [];
  for (const t of all) {
    const key = t.title.toLowerCase().trim();
    if (seen.has(key)) continue;

    const cat = categoryOf(t);
    const cap = PER_CATEGORY_CAP[cat] ?? DEFAULT_CAP;
    const count = perCategory.get(cat) ?? 0;
    if (count >= cap) continue;

    seen.add(key);
    perCategory.set(cat, count + 1);
    deduped.push(t);
  }

  const dist = [...perCategory.entries()].map(([c, n]) => `${c}=${n}`).join(" ");
  console.log(
    `[scout] gtrends=${gtrends.length} hn=${hn.length} rss=${rss.length} -> ${deduped.length} balanced (${dist})`
  );
  return deduped;
}
