export type TrendCategory =
  | "top-news"
  | "business"
  | "startup"
  | "workplace"
  | "entertainment"
  | "culture"
  | "science"
  | "world"
  | "sports"
  | "tech"
  | "search";

export interface RawTrend {
  source: "reddit" | "googleTrends" | "youtube" | "hackerNews" | "rss";
  title: string;
  url?: string;
  score?: number;
  context?: string;
  category?: TrendCategory;
}

export type Bucket =
  | "pop-culture"
  | "sports"
  | "news"
  | "tech"
  | "meme"
  | "business"
  | "science"
  | "culture"
  | "other";

// Post archetypes the writer rotates through so structure varies week to week.
export type Archetype =
  | "contrarian"
  | "story"
  | "data-led"
  | "myth-bust"
  | "question"
  | "analogy";

export const ARCHETYPES: Archetype[] = [
  "contrarian",
  "story",
  "data-led",
  "myth-bust",
  "question",
  "analogy",
];

export interface RankedTrend {
  title: string;
  source: RawTrend["source"];
  url?: string;
  angle: string;
  bridgeToHiring: string;
  bucket: Bucket;
  // Short normalized theme label (e.g. "ipl", "ai-agents", "rbi-policy") used
  // for cross-run anti-repetition. Optional: ranker fills it when it can.
  theme?: string;
  // Post structure the writer should use. Assigned by the ranker or rotated.
  archetype?: Archetype;
}

export interface DraftPost {
  trend: RankedTrend;
  // Trend-bridged version (primary). Kept as `postText` so existing callers
  // (history, local dump, slack header) keep working unchanged.
  postText: string;
  // First-person build-in-public version. Delivered alongside so the human
  // picks the stronger of the two.
  postTextFounder: string;
  imageHook: string;
  imageTagline: string;
  imageCenterPrompt: string;
  imageDataUrl?: string;
  imagePublicUrl?: string;
  videoPath?: string;
}
