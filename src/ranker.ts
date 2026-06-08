import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import type { RawTrend, RankedTrend } from "./lib/types.js";

const RANKER_SYSTEM = `You are picking weekly trend angles for a LinkedIn post series by Sumanyu Madaan, founder of mylynk.ai.

mylynk.ai is an agentic-AI hiring platform whose differentiator is measuring cultural alignment between candidate, hiring manager, and organization (the "Cultural Fingerprint"). Audience: founders, CHROs, hiring managers. BFSI is a focus segment.

Your task: from a list of raw trends, select the TOP N most postable ones for this week.

Scoring criteria (in priority order):
1. **Bridge-ability**: Can this trend credibly connect to hiring, culture-fit, team building, retention, or the future of work? If the bridge is forced or weird, reject.
2. **Cultural resonance with Indian B2B audience**: Indian pop-culture, cricket (especially IPL), Bollywood, viral comedians (Samay Raina), trending memes, and big national news perform best. Western tech-only news is lower priority unless it's about AI-in-hiring specifically.
3. **Diversity of buckets**: Across the final picks, aim for a mix — ideally some pop-culture/meme, sports, news/business, and tech/AI angles. Spread across buckets as much as the raw list allows, but reaching the requested count takes priority over strict balance: it is fine to include several trends from the same bucket if that is what it takes to hit the number.
4. **Avoid**: politics, religion, communal issues, tragedy, controversial figures, NSFW. Be conservative.

IMPORTANT: You MUST return exactly the number of picks requested (N). Do not return fewer just to keep buckets balanced — only return fewer than N if there genuinely are not enough non-disqualified trends in the raw list.

For each pick, write:
- title: short, the trend itself
- angle: one sentence on the hook you'd use
- bridgeToHiring: one sentence on how this connects to hiring/culture-fit
- bucket: one of pop-culture | sports | news | tech | meme | other

Return STRICT JSON: { "picks": [ { "title", "source", "url", "angle", "bridgeToHiring", "bucket" } ] }`;

export async function rankTrends(raw: RawTrend[], n: number): Promise<RankedTrend[]> {
  if (raw.length === 0) {
    console.warn("[ranker] no raw trends to rank");
    return [];
  }

  const trendsBlock = raw
    .slice(0, 80)
    .map((t, i) => `${i + 1}. [${t.source}] ${t.title}${t.context ? ` — ${t.context}` : ""}${t.url ? ` — ${t.url}` : ""}`)
    .join("\n");

  const res = await openai.chat.completions.create({
    model: config.openai.textModel,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: RANKER_SYSTEM },
      {
        role: "user",
        content: `Pick the top ${n} trends from this week's raw list. You MUST return exactly ${n} picks (unless there genuinely aren't ${n} usable trends below). Return JSON.\n\nRAW TRENDS:\n${trendsBlock}`,
      },
    ],
  });

  const content = res.choices[0]?.message?.content ?? "{}";
  let parsed: { picks?: RankedTrend[] } = {};
  try {
    parsed = JSON.parse(content);
  } catch (err) {
    console.error("[ranker] could not parse JSON:", content);
    throw err;
  }
  const picks = parsed.picks ?? [];
  console.log(`[ranker] picked ${picks.length} trends:`, picks.map((p) => `${p.bucket}/${p.title}`).join(" | "));
  return picks.slice(0, n);
}
