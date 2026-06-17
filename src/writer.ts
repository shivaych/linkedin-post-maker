import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import { styleGuide } from "./voice/styleGuide.js";
import { pastPosts } from "./voice/pastPosts.js";
import { applyEmphasisToUnicode, stripDashes } from "./lib/unicode.js";
import type { Archetype, RankedTrend, DraftPost } from "./lib/types.js";

const FEW_SHOT_COUNT = 4;

// Few-shots exist to teach VOICE, length, and formatting, not topic. The old
// version matched examples to the trend's topic (cricket trend -> cricket
// examples), which made every cricket/AI post parrot the same framing. Instead
// we spread examples evenly across the corpus and rotate the window per trend,
// so each post sees a varied set and stops borrowing one topic's template.
function pickFewShot(trend: RankedTrend): string[] {
  const n = pastPosts.length;
  if (n <= FEW_SHOT_COUNT) return [...pastPosts];
  const start = hashString(trend.title) % n;
  const step = Math.max(1, Math.floor(n / FEW_SHOT_COUNT));
  const picked: string[] = [];
  for (let i = 0; i < FEW_SHOT_COUNT; i++) {
    picked.push(pastPosts[(start + i * step) % n]!);
  }
  return picked;
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const ARCHETYPE_GUIDE: Record<Archetype, string> = {
  contrarian: "Open by challenging a belief the audience holds. State the common view, then flip it.",
  story: "Open mid-scene with a short narrative or anecdote. Let the story carry the point before you name it.",
  "data-led": "Open with a single striking number or stat, then unpack what it really means.",
  "myth-bust": "Name a widely repeated myth in the first line, then dismantle it with a sharper truth.",
  question: "Open with a provocative question the reader will answer in their head, then explore it.",
  analogy: "Build one extended metaphor from the trend and carry it through to the hiring insight.",
};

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

  const archetype = trend.archetype ?? "analogy";
  const archetypeNote = ARCHETYPE_GUIDE[archetype] ?? ARCHETYPE_GUIDE.analogy;

  const userMsg = `# Trend
Title: ${trend.title}
Bucket: ${trend.bucket}
Angle: ${trend.angle}
Bridge to hiring: ${trend.bridgeToHiring}
${trend.url ? `Source: ${trend.url}` : ""}

# Required opening structure for THIS post: ${archetype}
${archetypeNote}
Do not default to the cricket/sambar/dating analogies unless the trend itself is about that. Match the structure above.

# Reference posts from Sumanyu (match this VOICE, length, and formatting, NOT the topic)
${examplesBlock}

# Now write
Write the LinkedIn post for the trend above using the required opening structure. Follow the style guide. Return the JSON.`;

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
