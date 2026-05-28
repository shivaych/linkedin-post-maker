import { fetchRedditTrends } from "./reddit.js";
import { fetchGoogleTrendsIndia } from "./googleTrends.js";
import { fetchYouTubeTrendingIndia } from "./youtube.js";
import { fetchHackerNewsTrends } from "./hackerNews.js";
import { fetchRssTrends } from "./rss.js";
import type { RawTrend } from "../lib/types.js";

export async function scoutTrends(): Promise<RawTrend[]> {
  const [reddit, gtrends, youtube, hn, rss] = await Promise.all([
    fetchRedditTrends(),
    fetchGoogleTrendsIndia(),
    fetchYouTubeTrendingIndia(),
    fetchHackerNewsTrends(),
    fetchRssTrends(),
  ]);

  const all = [...reddit, ...gtrends, ...youtube, ...hn, ...rss];

  const seen = new Set<string>();
  const deduped: RawTrend[] = [];
  for (const t of all) {
    const key = t.title.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(t);
  }

  console.log(
    `[scout] reddit=${reddit.length} gtrends=${gtrends.length} youtube=${youtube.length} hn=${hn.length} rss=${rss.length} total=${deduped.length}`
  );
  return deduped;
}
