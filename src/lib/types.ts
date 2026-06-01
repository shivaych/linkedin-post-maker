export interface RawTrend {
  source: "reddit" | "googleTrends" | "youtube" | "hackerNews" | "rss";
  title: string;
  url?: string;
  score?: number;
  context?: string;
}

export interface RankedTrend {
  title: string;
  source: RawTrend["source"];
  url?: string;
  angle: string;
  bridgeToHiring: string;
  bucket: "pop-culture" | "sports" | "news" | "tech" | "meme" | "other";
}

export interface DraftPost {
  trend: RankedTrend;
  postText: string;
  imageHook: string;
  imageTagline: string;
  imageCenterPrompt: string;
  imageDataUrl?: string;
  imagePublicUrl?: string;
}
