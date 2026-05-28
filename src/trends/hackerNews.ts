import type { RawTrend } from "../lib/types.js";

interface HnItem {
  id: number;
  title?: string;
  url?: string;
  score?: number;
  descendants?: number;
}

// Hacker News top stories — used for one "AI/tech in hiring" angle per week.
// Free, no auth needed.
export async function fetchHackerNewsTrends(limit = 15): Promise<RawTrend[]> {
  try {
    const topIds = (await (await fetch("https://hacker-news.firebaseio.com/v0/topstories.json")).json()) as number[];
    const subset = topIds.slice(0, limit);
    const items = await Promise.all(
      subset.map((id) =>
        fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then((r) => r.json() as Promise<HnItem>)
      )
    );
    return items
      .filter((i) => i && i.title)
      .map((i): RawTrend => ({
        source: "hackerNews",
        title: i.title!,
        url: i.url ?? `https://news.ycombinator.com/item?id=${i.id}`,
        score: i.score ?? 0,
        context: `HN · ${i.score ?? 0} points · ${i.descendants ?? 0} comments`,
      }));
  } catch (err) {
    console.warn("[hackerNews] failed:", (err as Error).message);
    return [];
  }
}
