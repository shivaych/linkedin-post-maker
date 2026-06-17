import { XMLParser } from "fast-xml-parser";
import type { RawTrend, TrendCategory } from "../lib/types.js";

interface FeedConfig {
  name: string;
  url: string;
  limit: number;
  category: TrendCategory;
}

// Broad source mix so the ranker has a genuinely diverse menu. Cricket/sports
// is deliberately a small slice now (it used to dominate the pool). Per-feed
// failures are non-fatal (fetchFeed returns []), so an occasionally flaky feed
// just drops out for that run.
const FEEDS: FeedConfig[] = [
  // General India news
  { name: "TOI Top", url: "https://timesofindia.indiatimes.com/rssfeedstopstories.cms", limit: 8, category: "top-news" },
  { name: "Indian Express", url: "https://indianexpress.com/feed/", limit: 6, category: "top-news" },
  { name: "The Hindu National", url: "https://www.thehindu.com/news/national/feeder/default.rss", limit: 5, category: "top-news" },

  // Business / startup / economy
  { name: "ET Startups", url: "https://economictimes.indiatimes.com/small-biz/startups/rssfeeds/11993050.cms", limit: 6, category: "startup" },
  { name: "YourStory", url: "https://yourstory.com/feed", limit: 6, category: "startup" },
  { name: "Inc42", url: "https://inc42.com/feed/", limit: 5, category: "startup" },
  { name: "Moneycontrol Business", url: "https://www.moneycontrol.com/rss/business.xml", limit: 5, category: "business" },
  { name: "ET Markets", url: "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms", limit: 4, category: "business" },

  // Entertainment / culture beyond cricket
  { name: "TOI Entertainment", url: "https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms", limit: 5, category: "entertainment" },
  { name: "Film Companion", url: "https://www.filmcompanion.in/feed", limit: 4, category: "entertainment" },
  { name: "Bollywood Hungama", url: "https://www.bollywoodhungama.com/rss/news.xml", limit: 4, category: "entertainment" },

  // Science / world / "did you know"
  { name: "ScienceDaily Top", url: "https://www.sciencedaily.com/rss/top.xml", limit: 5, category: "science" },
  { name: "BBC Science", url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml", limit: 4, category: "science" },
  { name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml", limit: 5, category: "world" },

  // Sports — deliberately small now
  { name: "TOI Sports", url: "https://timesofindia.indiatimes.com/rssfeeds/4719148.cms", limit: 4, category: "sports" },
  { name: "ESPN Cricinfo", url: "https://www.espncricinfo.com/rss/content/story/feeds/0.xml", limit: 3, category: "sports" },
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
        category: feed.category,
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
