// @ts-expect-error — google-trends-api ships no types
import googleTrends from "google-trends-api";
import type { RawTrend } from "../lib/types.js";

interface DailyTrend {
  title: { query: string };
  formattedTraffic: string;
  articles?: { title: string; url: string }[];
}

export async function fetchGoogleTrendsIndia(): Promise<RawTrend[]> {
  try {
    const raw = await googleTrends.dailyTrends({
      geo: "IN",
      trendDate: new Date(),
    });
    const parsed = JSON.parse(raw);
    const days = parsed?.default?.trendingSearchesDays ?? [];
    const trends: RawTrend[] = [];
    for (const day of days) {
      for (const t of day.trendingSearches ?? []) {
        const dt = t as DailyTrend;
        trends.push({
          source: "googleTrends",
          title: dt.title.query,
          url: dt.articles?.[0]?.url,
          context: `India · ${dt.formattedTraffic} searches${dt.articles?.[0]?.title ? ` · ${dt.articles[0].title}` : ""}`,
        });
      }
    }
    return trends;
  } catch (err) {
    console.warn("[googleTrends] failed:", (err as Error).message);
    return [];
  }
}
