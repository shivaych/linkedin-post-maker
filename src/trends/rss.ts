import { XMLParser } from "fast-xml-parser";
import type { RawTrend } from "../lib/types.js";

interface FeedConfig {
  name: string;
  url: string;
  limit: number;
}

const FEEDS: FeedConfig[] = [
  { name: "TOI Top", url: "https://timesofindia.indiatimes.com/rssfeedstopstories.cms", limit: 10 },
  { name: "TOI Entertainment", url: "https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms", limit: 8 },
  { name: "TOI Sports", url: "https://timesofindia.indiatimes.com/rssfeeds/4719148.cms", limit: 8 },
  { name: "ESPN Cricinfo", url: "https://www.espncricinfo.com/rss/content/story/feeds/0.xml", limit: 8 },
  { name: "Indian Express", url: "https://indianexpress.com/feed/", limit: 8 },
  { name: "The Hindu National", url: "https://www.thehindu.com/news/national/feeder/default.rss", limit: 6 },
];

interface RssItem {
  title?: string;
  link?: string;
  description?: string;
  pubDate?: string;
}

const parser = new XMLParser({ ignoreAttributes: true, trimValues: true });

async function fetchFeed(feed: FeedConfig): Promise<RawTrend[]> {
  try {
    const res = await fetch(feed.url, {
      headers: { "User-Agent": "mylynk-post-agent/0.1 (+rss)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.warn(`[rss] ${feed.name} HTTP ${res.status}`);
      return [];
    }
    const xml = await res.text();
    const parsed = parser.parse(xml);
    const channel = parsed?.rss?.channel ?? parsed?.feed;
    const itemsRaw = channel?.item ?? channel?.entry ?? [];
    const items: RssItem[] = Array.isArray(itemsRaw) ? itemsRaw : [itemsRaw];

    return items
      .slice(0, feed.limit)
      .filter((i) => i?.title)
      .map((i): RawTrend => ({
        source: "rss" as const,
        title: typeof i.title === "string" ? i.title : String(i.title ?? ""),
        url: typeof i.link === "string" ? i.link : undefined,
        context: `${feed.name}${i.pubDate ? ` · ${i.pubDate}` : ""}`,
      }));
  } catch (err) {
    console.warn(`[rss] ${feed.name} failed:`, (err as Error).message);
    return [];
  }
}

export async function fetchRssTrends(): Promise<RawTrend[]> {
  const results = await Promise.all(FEEDS.map(fetchFeed));
  return results.flat();
}
