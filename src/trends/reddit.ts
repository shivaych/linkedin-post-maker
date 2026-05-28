import Snoowrap from "snoowrap";
import { config, hasReddit } from "../lib/config.js";
import type { RawTrend } from "../lib/types.js";

const SUBREDDITS = [
  "india",
  "IndianMemeTemplates",
  "CricketShitpost",
  "IndianStartups",
  "Cricket",
  "bollywood",
];

export async function fetchRedditTrends(perSub = 8): Promise<RawTrend[]> {
  if (!hasReddit()) {
    console.warn("[reddit] credentials missing — skipping");
    return [];
  }
  const r = new Snoowrap({
    userAgent: config.reddit.userAgent,
    clientId: config.reddit.clientId,
    clientSecret: config.reddit.clientSecret,
    username: config.reddit.username,
    password: config.reddit.password,
  });

  const out: RawTrend[] = [];
  for (const sub of SUBREDDITS) {
    try {
      const posts = await r.getSubreddit(sub).getTop({ time: "week", limit: perSub });
      for (const p of posts) {
        out.push({
          source: "reddit",
          title: p.title,
          url: `https://reddit.com${p.permalink}`,
          score: p.score,
          context: `r/${sub} · ${p.score} upvotes · ${p.num_comments} comments`,
        });
      }
    } catch (err) {
      console.warn(`[reddit] r/${sub} failed:`, (err as Error).message);
    }
  }
  return out;
}
