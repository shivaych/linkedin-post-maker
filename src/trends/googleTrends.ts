import { XMLParser } from "fast-xml-parser";
import type { RawTrend } from "../lib/types.js";

// The google-trends-api package's dailyTrends endpoint now returns HTML (it
// broke with "Unexpected token '<'"), so we hit the public Daily Trends RSS
// feed directly and parse it with fast-xml-parser, same as src/trends/rss.ts.
// This is live "what India is searching today" signal — a strong novelty source.
const TRENDS_RSS = "https://trends.google.com/trending/rss?geo=IN";

const parser = new XMLParser({ ignoreAttributes: true, trimValues: true });

interface TrendsRssItem {
  title?: string;
  link?: string;
  "ht:approx_traffic"?: string;
  "ht:news_item"?:
    | { "ht:news_item_title"?: string; "ht:news_item_url"?: string }
    | { "ht:news_item_title"?: string; "ht:news_item_url"?: string }[];
}

function firstNewsItem(item: TrendsRssItem): { title?: string; url?: string } {
  const ni = item["ht:news_item"];
  if (!ni) return {};
  const first = Array.isArray(ni) ? ni[0] : ni;
  return { title: first?.["ht:news_item_title"], url: first?.["ht:news_item_url"] };
}

export async function fetchGoogleTrendsIndia(): Promise<RawTrend[]> {
  try {
    const res = await fetch(TRENDS_RSS, {
      headers: { "User-Agent": "mylynk-post-agent/0.1 (+trends)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.warn(`[googleTrends] HTTP ${res.status}`);
      return [];
    }
    const xml = await res.text();
    const parsed = parser.parse(xml);
    const itemsRaw = parsed?.rss?.channel?.item ?? [];
    const items: TrendsRssItem[] = Array.isArray(itemsRaw) ? itemsRaw : [itemsRaw];

    return items
      .filter((i) => i?.title)
      .map((i): RawTrend => {
        const news = firstNewsItem(i);
        const traffic = i["ht:approx_traffic"];
        return {
          source: "googleTrends",
          title: String(i.title),
          url: news.url ?? (typeof i.link === "string" ? i.link : undefined),
          context: `India search${traffic ? ` · ${traffic}` : ""}${news.title ? ` · ${news.title}` : ""}`,
          category: "search",
        };
      });
  } catch (err) {
    console.warn("[googleTrends] failed:", (err as Error).message);
    return [];
  }
}
