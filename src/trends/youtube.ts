import { google } from "googleapis";
import { config, hasYouTube } from "../lib/config.js";
import type { RawTrend } from "../lib/types.js";

export async function fetchYouTubeTrendingIndia(limit = 25): Promise<RawTrend[]> {
  if (!hasYouTube()) {
    console.warn("[youtube] api key missing — skipping");
    return [];
  }
  const yt = google.youtube({ version: "v3", auth: config.youtube.apiKey });
  try {
    const res = await yt.videos.list({
      part: ["snippet", "statistics"],
      chart: "mostPopular",
      regionCode: "IN",
      maxResults: limit,
    });
    return (res.data.items ?? []).map((v): RawTrend => ({
      source: "youtube",
      title: v.snippet?.title ?? "",
      url: `https://youtube.com/watch?v=${v.id}`,
      score: Number(v.statistics?.viewCount ?? 0),
      context: `${v.snippet?.channelTitle} · ${Number(v.statistics?.viewCount ?? 0).toLocaleString()} views`,
    }));
  } catch (err) {
    console.warn("[youtube] failed:", (err as Error).message);
    return [];
  }
}
