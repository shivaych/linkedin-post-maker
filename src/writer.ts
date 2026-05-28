import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import { styleGuide } from "./voice/styleGuide.js";
import { pastPosts } from "./voice/pastPosts.js";
import { applyEmphasisToUnicode } from "./lib/unicode.js";
import type { RankedTrend, DraftPost } from "./lib/types.js";

const FEW_SHOT_COUNT = 4;

function pickFewShot(trend: RankedTrend): string[] {
  const sorted = [...pastPosts].sort((a, b) => {
    const aHas = relevance(a, trend);
    const bHas = relevance(b, trend);
    return bHas - aHas;
  });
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

# Image prompt
After the post, ALSO output a single-line image prompt for an accompanying square (1024x1024) LinkedIn image.
Style: clean, modern, brandable, square aspect. Subtle visual metaphor tied to the trend + a one-line piece of typography pulled from the post. Avoid stock-photo feel. Avoid faces of real people. Indian cultural visual cues welcome when the trend warrants. Earthy/professional palette.

# Final output format (STRICT)
Return JSON with two keys:
{
  "postText": "<the full post body with **markdown bold** and *markdown italic*, ending with the hashtag block>",
  "imagePrompt": "<one line>"
}
No prose outside the JSON.`;

export async function writePost(trend: RankedTrend): Promise<DraftPost> {
  const examples = pickFewShot(trend);
  const examplesBlock = examples
    .map((p, i) => `--- EXAMPLE ${i + 1} ---\n${p}`)
    .join("\n\n");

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
          required: ["postText", "imagePrompt"],
          properties: {
            postText: { type: "string", description: "Full LinkedIn post with markdown **bold** and *italic*, ending with hashtag block." },
            imagePrompt: { type: "string", description: "Single-line image prompt for the accompanying square graphic." },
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
  const parsed = JSON.parse(content) as { postText?: string; imagePrompt?: string };
  if (!parsed.postText || !parsed.imagePrompt) {
    throw new Error(`writer: malformed output: ${content.slice(0, 200)}`);
  }

  const finalText = applyEmphasisToUnicode(parsed.postText);
  return { trend, postText: finalText, imagePrompt: parsed.imagePrompt };
}
