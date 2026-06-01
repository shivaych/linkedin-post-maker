import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import { styleGuide } from "./voice/styleGuide.js";
import { pastPosts } from "./voice/pastPosts.js";
import { applyEmphasisToUnicode, stripDashes } from "./lib/unicode.js";
import type { RankedTrend, DraftPost } from "./lib/types.js";

const FEW_SHOT_COUNT = 4;

function pickFewShot(trend: RankedTrend): string[] {
  const sorted = [...pastPosts].sort((a, b) => relevance(b, trend) - relevance(a, trend));
  return sorted.slice(0, FEW_SHOT_COUNT);
}

function relevance(post: string, trend: RankedTrend): number {
  const lower = post.toLowerCase();
  let s = 0;
  if (trend.bucket === "sports" && (lower.includes("kohli") || lower.includes("csk") || lower.includes("ipl"))) s += 3;
  if (trend.bucket === "pop-culture" && (lower.includes("samay") || lower.includes("sambar") || lower.includes("dating"))) s += 3;
  if (trend.bucket === "tech" && (lower.includes("ai") || lower.includes("token") || lower.includes("claude"))) s += 3;
  if (trend.bucket === "meme" && lower.includes("samay")) s += 3;
  return s;
}

const WRITER_SYSTEM = `${styleGuide}

# Companion image
The post will be paired with a 1200x1200 LinkedIn graphic in mylynk.ai's house style: cream paper background, bold serif text TOP and BOTTOM, single central illustration, real mylynk.ai logo at the bottom.
You must output three short pieces for the image:
- imageHook: 4–10 words. Bold statement that sits at the top of the image. Should mirror the post's opening hook but tighter. Example: "Some players save matches. Some save the season."
- imageTagline: 3–8 words. Bottom-of-image payoff/CTA. Crisp. Example: "Hire for the season!" or "No more sambar-paneer hires."
- imageCenterPrompt: ONE LINE describing the single central illustration. NO text, NO logos, NO real faces, NO multiple subjects. Strong silhouette / flat editorial style. Example: "cricket batsman silhouette in mid-shot, side view" or "two Indian curry bowls labeled sambar and paneer with a plus sign between them"

Use plain English in these three fields (no markdown emphasis, no unicode bold) — they will be rendered as image text and don't need transformation.

# Final output (STRICT JSON, no prose)
{
  "postText": "<full post with **bold** / *italic*, ending with hashtag block>",
  "imageHook": "<top text>",
  "imageTagline": "<bottom text>",
  "imageCenterPrompt": "<one line>"
}`;

export async function writePost(trend: RankedTrend): Promise<DraftPost> {
  const examples = pickFewShot(trend);
  const examplesBlock = examples.map((p, i) => `--- EXAMPLE ${i + 1} ---\n${p}`).join("\n\n");

  const userMsg = `# Trend
Title: ${trend.title}
Bucket: ${trend.bucket}
Angle: ${trend.angle}
Bridge to hiring: ${trend.bridgeToHiring}
${trend.url ? `Source: ${trend.url}` : ""}

# Reference posts from Sumanyu (match this voice, length, and formatting exactly)
${examplesBlock}

# Now write
Write the LinkedIn post for the trend above. Follow the style guide. Return the JSON.`;

  const res = await openai.chat.completions.create({
    model: config.openai.textModel,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "linkedin_post",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["postText", "imageHook", "imageTagline", "imageCenterPrompt"],
          properties: {
            postText: { type: "string" },
            imageHook: { type: "string" },
            imageTagline: { type: "string" },
            imageCenterPrompt: { type: "string" },
          },
        },
      },
    },
    messages: [
      { role: "system", content: WRITER_SYSTEM },
      { role: "user", content: userMsg },
    ],
  });

  const content = res.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(content) as {
    postText?: string;
    imageHook?: string;
    imageTagline?: string;
    imageCenterPrompt?: string;
  };

  if (!parsed.postText || !parsed.imageHook || !parsed.imageTagline || !parsed.imageCenterPrompt) {
    throw new Error(`writer: malformed output: ${content.slice(0, 200)}`);
  }

  return {
    trend,
    postText: applyEmphasisToUnicode(parsed.postText),
    imageHook: stripDashes(parsed.imageHook),
    imageTagline: stripDashes(parsed.imageTagline),
    imageCenterPrompt: parsed.imageCenterPrompt,
  };
}
