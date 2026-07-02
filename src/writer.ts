import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import { styleGuide } from "./voice/styleGuide.js";
import { founderRefs } from "./voice/founderRefs.js";
import { toPlainPost, stripDashes } from "./lib/unicode.js";
import type { Archetype, RankedTrend, DraftPost } from "./lib/types.js";

// Reference posts teach VOICE and formatting, not topic. We feed all of them
// (there are only a handful) so the model anchors hard on the plain, candid,
// no-gimmick founder style and doesn't drift back to the old unicode-bold +
// hashtag-wall template.
function referenceBlock(): string {
  return founderRefs
    .map((r, i) => `--- REFERENCE ${i + 1} (${r.author}) ---\n${r.text}`)
    .join("\n\n");
}

const ARCHETYPE_GUIDE: Record<Archetype, string> = {
  contrarian: "Open by challenging a belief the audience holds. State the common view, then flip it.",
  story: "Open mid-scene with a short narrative or anecdote. Let the story carry the point before you name it.",
  "data-led": "Open with a single striking number or stat, then unpack what it really means.",
  "myth-bust": "Name a widely repeated myth in the first line, then dismantle it with a sharper truth.",
  question: "Open with a provocative question the reader will answer in their head, then explore it.",
  analogy: "Open on the trend itself, concretely, then make the point. Keep any comparison to a single light touch, never an extended metaphor.",
};

export async function writePost(trend: RankedTrend): Promise<DraftPost> {
  const archetype = trend.archetype ?? "data-led";
  const archetypeNote = ARCHETYPE_GUIDE[archetype] ?? ARCHETYPE_GUIDE["data-led"];

  const userMsg = `# Trend
Title: ${trend.title}
Bucket: ${trend.bucket}
Angle: ${trend.angle}
Bridge to hiring: ${trend.bridgeToHiring}
${trend.url ? `Source: ${trend.url}` : ""}

# Opening for the trendPost: ${archetype}
${archetypeNote}
Do not fall back on cricket / sambar-paneer / Samay / dating tropes unless the trend itself is literally about that.

# Reference posts (match this VOICE, length, and plain-text formatting, NOT the topic or the author's company)
${referenceBlock()}

# Now write
Return the JSON with both posts (trendPost + founderPost) and the three image fields. Plain text only. No unicode bold, no markdown emphasis, no hashtag block.`;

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
          required: ["trendPost", "founderPost", "imageHook", "imageTagline", "imageCenterPrompt"],
          properties: {
            trendPost: { type: "string" },
            founderPost: { type: "string" },
            imageHook: { type: "string" },
            imageTagline: { type: "string" },
            imageCenterPrompt: { type: "string" },
          },
        },
      },
    },
    messages: [
      { role: "system", content: styleGuide },
      { role: "user", content: userMsg },
    ],
  });

  const content = res.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(content) as {
    trendPost?: string;
    founderPost?: string;
    imageHook?: string;
    imageTagline?: string;
    imageCenterPrompt?: string;
  };

  if (
    !parsed.trendPost ||
    !parsed.founderPost ||
    !parsed.imageHook ||
    !parsed.imageTagline ||
    !parsed.imageCenterPrompt
  ) {
    throw new Error(`writer: malformed output: ${content.slice(0, 200)}`);
  }

  return {
    trend,
    postText: toPlainPost(parsed.trendPost),
    postTextFounder: toPlainPost(parsed.founderPost),
    imageHook: stripDashes(parsed.imageHook),
    imageTagline: stripDashes(parsed.imageTagline),
    imageCenterPrompt: parsed.imageCenterPrompt,
  };
}
