import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import type { RawTrend, RankedTrend } from "./lib/types.js";

const RANKER_SYSTEM = `You are picking weekly trend angles for a LinkedIn post series by Sumanyu Madaan, founder of mylynk.ai.

mylynk.ai is an agentic-AI hiring platform whose differentiator is measuring cultural alignment between candidate, hiring manager, and organization (the "Cultural Fingerprint"). Audience: founders, CHROs, hiring managers. BFSI is a focus segment.

Your task: from a list of raw trends, select the TOP N most postable ones for this week. Optimise for FRESHNESS and VARIETY. The series has historically leaned too hard on cricket and AI; actively counterbalance that.

Scoring criteria:
1. **Bridge-ability**: Can this trend credibly connect to hiring, culture-fit, team building, retention, leadership, or the future of work? If the bridge is forced or weird, reject. Bridges should be specific and surprising, not the generic "cultural fit matters" line every time.
2. **Novelty**: Prefer specific, timely, surprising stories over evergreen restatements. A fresh business saga, a science finding, an offbeat cultural moment, or a startup drama is usually more interesting than another cricket or AI take. Reward angles the audience has NOT seen from this series before.
3. **Diversity (HARD CONSTRAINT)**: The final N picks MUST span at least 4 distinct buckets, with NO MORE THAN 3 picks from any single bucket. At most 2 picks may be 'sports' and at most 2 may be 'tech'. Pull the rest from business, news, science, culture, pop-culture, meme, and other. Do not return a list dominated by any one bucket (including business).
4. **Cultural range**: Indian and global both work. Draw from business and startup sagas, markets/economy, science and space, design, music and film (beyond Bollywood clichés), festivals and regional culture, food, history, sport beyond cricket, and genuinely viral moments. Keep it relatable to an Indian B2B audience but do not default to cricket/Bollywood.
5. **Avoid**: politics, religion, communal issues, tragedy, controversial figures, NSFW. Be conservative.

You will be given a list of themes used in RECENT WEEKS. Do NOT pick anything close to those themes again. Treat near-duplicates of recent themes as disqualified.

IMPORTANT: You MUST return exactly the number of picks requested (N), honouring the diversity constraint. Only return fewer than N if there genuinely are not enough usable, non-repetitive trends.

For each pick, write:
- title: short, the trend itself
- source: the source tag from the raw item
- url: the url if present
- angle: one sentence on the hook you'd use (make it specific, not generic)
- bridgeToHiring: one sentence on how this connects to hiring/culture-fit (vary the framing across picks)
- bucket: one of pop-culture | sports | news | tech | meme | business | science | culture | other
- theme: a 1-3 word normalized label for the underlying topic (e.g. "ipl", "ai-agents", "rbi-policy", "isro-launch") used to prevent repeats across weeks
- archetype: the post structure best suited to this trend, one of: contrarian (challenge a common belief) | story (narrative/anecdote) | data-led (open with a stat) | myth-bust (debunk) | question (provoke with a question) | analogy (extended metaphor). Spread archetypes across the picks; do NOT make them all analogy.

Return STRICT JSON: { "picks": [ { "title", "source", "url", "angle", "bridgeToHiring", "bucket", "theme", "archetype" } ] }`;

export async function rankTrends(
  raw: RawTrend[],
  n: number,
  recentThemes: string[] = []
): Promise<RankedTrend[]> {
  if (raw.length === 0) {
    console.warn("[ranker] no raw trends to rank");
    return [];
  }

  const trendsBlock = raw
    .slice(0, 90)
    .map(
      (t, i) =>
        `${i + 1}. [${t.category ?? t.source}] ${t.title}${t.context ? ` — ${t.context}` : ""}${t.url ? ` — ${t.url}` : ""}`
    )
    .join("\n");

  const avoidBlock = recentThemes.length
    ? `\n\nRECENT THEMES TO AVOID (already used in the last few weeks, do NOT repeat or pick near-duplicates):\n${recentThemes.map((t) => `- ${t}`).join("\n")}`
    : "";

  const res = await openai.chat.completions.create({
    model: config.openai.textModel,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: RANKER_SYSTEM },
      {
        role: "user",
        content: `Pick the top ${n} trends from this week's raw list. You MUST return exactly ${n} picks spanning at least 4 buckets, with at most 2 sports and at most 2 tech. Return JSON.${avoidBlock}\n\nRAW TRENDS:\n${trendsBlock}`,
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
  const picks = (parsed.picks ?? []).slice(0, n);
  const buckets = new Set(picks.map((p) => p.bucket));
  console.log(
    `[ranker] picked ${picks.length} trends across ${buckets.size} buckets:`,
    picks.map((p) => `${p.bucket}/${p.archetype ?? "?"}/${p.title}`).join(" | ")
  );
  return picks;
}
