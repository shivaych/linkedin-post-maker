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

// The three post styles a weekly run mixes. Each draft is ONE finished post of
// one of these types (no A/B pick anymore):
//   trend    - a trend bridged to a hiring / culture-fit insight
//   founder  - a first-person build-in-public post from Sumanyu
//   dottr    - a product showcase for mylynk.ai in the Dottr launch style,
//              delivered with a companion video
//   insight  - a short, problem-first personal realization essay (no pitch),
//              modeled on Muskaan Sancheti's LinkedIn post
export type PostType = "trend" | "founder" | "dottr" | "insight";

export interface DraftPost {
  trend: RankedTrend;
  // Which of the three mix styles this draft is. Optional so hand-built one-off
  // scripts (aiVideo, sendOne, sendVideo, testSlack) that predate the mix keep
  // compiling; the main pipeline always sets it.
  postType?: PostType;
  // The single finished post for this draft, already in its assigned voice.
  postText: string;
  // Legacy second version. The mix pipeline leaves this empty (one post per
  // draft); the old A/B two-post writer and the one-off scripts still set it,
  // and Slack renders the A/B layout only when it is non-empty.
  postTextFounder: string;
  imageHook: string;
  imageTagline: string;
  imageCenterPrompt: string;
  imageDataUrl?: string;
  imagePublicUrl?: string;
  videoPath?: string;
}
