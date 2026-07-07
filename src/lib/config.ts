import "dotenv/config";

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

function opt(name: string, fallback: string): string {
  return process.env[name] || fallback;
}

export const config = {
  openai: {
    apiKey: req("OPENAI_API_KEY"),
    textModel: opt("OPENAI_TEXT_MODEL", "gpt-4o"),
    imageModel: opt("OPENAI_IMAGE_MODEL", "gpt-image-1"),
  },
  slack: {
    webhookUrl: process.env.SLACK_WEBHOOK_URL ?? "",
    botToken: process.env.SLACK_BOT_TOKEN ?? "",
    channelId: process.env.SLACK_CHANNEL_ID ?? "",
  },
  reddit: {
    clientId: process.env.REDDIT_CLIENT_ID ?? "",
    clientSecret: process.env.REDDIT_CLIENT_SECRET ?? "",
    username: process.env.REDDIT_USERNAME ?? "",
    password: process.env.REDDIT_PASSWORD ?? "",
    userAgent: opt("REDDIT_USER_AGENT", "mylynk-post-agent/0.1"),
  },
  youtube: {
    apiKey: process.env.YOUTUBE_API_KEY ?? "",
  },
  dryRun: opt("DRY_RUN", "false").toLowerCase() === "true",
  historyWeeks: Math.max(1, Number(opt("HISTORY_WEEKS", "4"))),
  // Weekly post mix: each run produces this many finished posts, one per draft,
  // split across the styles. Defaults 3 trend + 4 founder + 3 dottr + 2 insight.
  mix: {
    trend: Math.max(0, Number(opt("MIX_TREND", "3"))),
    founder: Math.max(0, Number(opt("MIX_FOUNDER", "4"))),
    dottr: Math.max(0, Number(opt("MIX_DOTTR", "3"))),
    insight: Math.max(0, Number(opt("MIX_INSIGHT", "2"))),
  },
  // Video for the dottr showcase posts. "poster" = free deterministic ffmpeg
  // Ken Burns motion poster from the branded still (needs ffmpeg on PATH).
  // "sora" = OpenAI Sora cinematic clip (costs money per clip). "none" = skip.
  videoMode: opt("VIDEO_MODE", "poster").toLowerCase() as "poster" | "sora" | "none",
  soraModel: opt("SORA_MODEL", "sora-2"),
  soraSeconds: opt("SORA_SECONDS", "8"),
  soraSize: opt("SORA_SIZE", "720x1280"),
};

// Trend-backed posts (trend + founder styles) need a ranked trend each; dottr
// showcases and insight essays don't. This is how many trends the ranker must return.
export const trendsNeeded = config.mix.trend + config.mix.founder;
// Total finished posts per run.
export const postsPerRun =
  config.mix.trend + config.mix.founder + config.mix.dottr + config.mix.insight;

export function hasReddit(): boolean {
  return Boolean(
    config.reddit.clientId &&
    config.reddit.clientSecret &&
    config.reddit.username &&
    config.reddit.password
  );
}

export function hasYouTube(): boolean {
  return Boolean(config.youtube.apiKey);
}

export function slackMode(): "bot" | "webhook" | "none" {
  if (config.slack.botToken && config.slack.channelId) return "bot";
  if (config.slack.webhookUrl) return "webhook";
  return "none";
}
