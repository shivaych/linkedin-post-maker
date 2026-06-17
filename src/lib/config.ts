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
  postsPerRun: Number(opt("POSTS_PER_RUN", "10")),
  dryRun: opt("DRY_RUN", "false").toLowerCase() === "true",
  historyWeeks: Math.max(1, Number(opt("HISTORY_WEEKS", "4"))),
  // Experimental ffmpeg "motion poster" video per draft. Off by default; needs
  // ffmpeg on PATH and bot-mode Slack to deliver the mp4.
  generateVideo: opt("GENERATE_VIDEO", "false").toLowerCase() === "true",
};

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
