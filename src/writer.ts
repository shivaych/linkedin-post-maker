import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import { styleGuide } from "./voice/styleGuide.js";
import { founderRefs } from "./voice/founderRefs.js";
import { dottrRef, dottrStyleGuide, type ShowcaseAngle } from "./voice/dottrRefs.js";
import { insightRef, insightStyleGuide, type InsightSeed } from "./voice/insightRefs.js";
import { toPlainPost, stripDashes } from "./lib/unicode.js";
import type { Archetype, RankedTrend, DraftPost, PostType } from "./lib/types.js";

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

// Schema shared by every post style: one finished post + the three image fields.
const POST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["postText", "imageHook", "imageTagline", "imageCenterPrompt"],
  properties: {
    postText: { type: "string" },
    imageHook: { type: "string" },
    imageTagline: { type: "string" },
    imageCenterPrompt: { type: "string" },
  },
} as const;

interface RawPost {
  postText?: string;
  imageHook?: string;
  imageTagline?: string;
  imageCenterPrompt?: string;
}

async function runWriter(systemPrompt: string, userMsg: string): Promise<Required<RawPost>> {
  const res = await openai.chat.completions.create({
    model: config.openai.textModel,
    response_format: {
      type: "json_schema",
      json_schema: { name: "linkedin_post", strict: true, schema: POST_SCHEMA },
    },
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMsg },
    ],
  });

  const content = res.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(content) as RawPost;
  if (!parsed.postText || !parsed.imageHook || !parsed.imageTagline || !parsed.imageCenterPrompt) {
    throw new Error(`writer: malformed output: ${content.slice(0, 200)}`);
  }
  return parsed as Required<RawPost>;
}

function finish(trend: RankedTrend, postType: PostType, parsed: Required<RawPost>): DraftPost {
  return {
    trend,
    postType,
    postText: toPlainPost(parsed.postText),
    postTextFounder: "", // mix pipeline is one post per draft
    imageHook: stripDashes(parsed.imageHook),
    imageTagline: stripDashes(parsed.imageTagline),
    imageCenterPrompt: parsed.imageCenterPrompt,
  };
}

// Trend- or founder-mode post (founder plain voice). One finished post.
export async function writeTrendPost(trend: RankedTrend, postType: "trend" | "founder"): Promise<DraftPost> {
  const archetype = trend.archetype ?? "data-led";
  const archetypeNote = ARCHETYPE_GUIDE[archetype] ?? ARCHETYPE_GUIDE["data-led"];

  const modeBlock =
    postType === "trend"
      ? `# Mode: trend
Write the trend-mode post.
# Opening: ${archetype}
${archetypeNote}
Do not fall back on cricket / sambar-paneer / Samay / dating tropes unless the trend itself is literally about that.`
      : `# Mode: founder
Write the founder-mode post. First person, build in public. Use the trend below only as a light seed if it helps, or set it aside. Open on a real decision, number, or honest observation from building mylynk.ai or from hiring.`;

  const userMsg = `# Trend
Title: ${trend.title}
Bucket: ${trend.bucket}
Angle: ${trend.angle}
Bridge to hiring: ${trend.bridgeToHiring}
${trend.url ? `Source: ${trend.url}` : ""}

${modeBlock}

# Reference posts (match this VOICE, length, and plain-text formatting, NOT the topic or the author's company)
${referenceBlock()}

# Now write
Return the JSON with postText and the three image fields. Plain text only. No unicode bold, no markdown emphasis, no hashtag block.`;

  const parsed = await runWriter(styleGuide, userMsg);
  return finish(trend, postType, parsed);
}

// Dottr-style product showcase for mylynk.ai. No trend bridge required; leads
// with a mylynk.ai capability. Paired with a companion video downstream.
export async function writeDottrPost(showcase: ShowcaseAngle): Promise<DraftPost> {
  const userMsg = `# Showcase focus for this post
Lead with ${showcase.focus}
Open on this pain: ${showcase.pain}

# Reference post (match this STRUCTURE and energy, adapted to mylynk.ai, NOT the topic or the company Dottr)
${dottrRef}

# Now write
Return the JSON with postText and the three image fields. Follow the shape: pain, who feels it, reframe, "that's why we built mylynk.ai", how it works, the payoff, a punchy close, "mylynk.ai is live today", and end pointing at the video. Plain text, no em-dashes. A small hashtag set on the last line is fine.`;

  // A synthetic "trend" so the DraftPost shape (history, slack header) still
  // works; the showcase key doubles as the theme for anti-repetition.
  const trend: RankedTrend = {
    title: `mylynk.ai showcase: ${showcase.key}`,
    source: "rss",
    angle: showcase.focus,
    bridgeToHiring: showcase.focus,
    bucket: "business",
    theme: `showcase-${showcase.key}`,
  };

  const parsed = await runWriter(dottrStyleGuide, userMsg);
  return finish(trend, "dottr", parsed);
}

// Problem-first realization essay (Muskaan-style). Standalone, no trend bridge
// required; the mylynk.ai mention is optional and soft. No companion video.
export async function writeInsightPost(seed: InsightSeed): Promise<DraftPost> {
  const userMsg = `# Seed for this realization
Start from this common approach or belief: ${seed.tension}
Land the reframe on this shift: ${seed.reframe}

# Reference post (match this STRUCTURE, length, and candid energy, NOT the topic; the author is not Sumanyu)
${insightRef}

# Now write
Return the JSON with postText and the three image fields. Follow the shape: personal confession, how most people approach it, honest admission it did not work, the realization you operate the opposite way, one concrete small example, a "maybe the goal isn't X, maybe it's Y" reframe, and a soft one-line close. Plain text, no em-dashes, no hashtags. Do not turn it into a mylynk.ai pitch; a passing mention is optional and often better left out.`;

  // A synthetic "trend" so the DraftPost shape (history, slack header) still
  // works; the seed key doubles as the theme for anti-repetition.
  const trend: RankedTrend = {
    title: `insight: ${seed.key}`,
    source: "rss",
    angle: seed.reframe,
    bridgeToHiring: seed.reframe,
    bucket: "business",
    theme: `insight-${seed.key}`,
  };

  const parsed = await runWriter(insightStyleGuide, userMsg);
  return finish(trend, "insight", parsed);
}
