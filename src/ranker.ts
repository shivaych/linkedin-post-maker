import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import type { RawTrend, RankedTrend } from "./lib/types.js";

const RANKER_SYSTEM = `You are picking weekly trend angles for a LinkedIn post series by Sumanyu Madaan, founder of mylynk.ai.

mylynk.ai is an agentic-AI hiring platform whose differentiator is measuring cultural alignment between candidate, hiring manager, and organization (the "Cultural Fingerprint"). Audience: founders, CHROs, hiring managers. BFSI is a focus segment.

Your task: from a list of raw trends, select the TOP N most postable ones for this week. The single most important quality is VIRALITY FOR AN INDIAN AUDIENCE: pick stories a typical Indian professional on LinkedIn would already recognize, be talking about, or have an opinion on. A clever-but-obscure topic always loses to a recognizable, talked-about one.

Scoring criteria (in priority order):
1. **India-virality / recognizability (MOST IMPORTANT)**: Would a working Indian professional immediately recognize this story and care? Prefer things genuinely trending in India this week: big startup/funding news, market moves, a viral moment, a hit film/show/song, a sporting event everyone watched, a relatable workplace or city story. REJECT abstract global novelties that don't register in India — e.g. niche lab science ("superconductivity breakthrough", "new exoplanet"), foreign domestic politics, obscure overseas business. If you would have to explain why the topic matters before making your point, it is too obscure — skip it. Google Trends India items (high "approx_traffic") and items from Indian outlets are strong virality signals; weight them heavily.
2. **Bridge-ability**: Can this trend credibly connect to hiring, culture-fit, team building, retention, leadership, or the future of work? If the bridge is forced or weird, reject. Bridges should be specific and surprising, not the generic "cultural fit matters" line every time.
3. **Freshness**: Prefer specific, timely stories from THIS week over evergreen restatements, but freshness never trumps recognizability — a fresh-but-obscure item still loses to a widely-talked-about one. Reward angles the audience has NOT seen from this series before.
4. **Diversity (HARD CONSTRAINT)**: The final N picks MUST span at least 3 distinct buckets, with NO MORE THAN 3 picks from any single bucket. At most 2 picks may be 'sports' and at most 2 may be 'tech'. Pull the rest from business, news, pop-culture, culture, meme, and other. Variety must come from DIFFERENT recognizable Indian stories, never from reaching for an obscure topic just to fill a bucket. If you cannot fill a bucket with something genuinely viral, leave it and double up on another recognizable bucket instead.
5. **Cultural range (within what's recognizable)**: Draw from Indian startup and business sagas, markets/economy, films, music and OTT shows, viral internet moments, festivals and regional culture, food, and sport beyond cricket. Global stories are fine ONLY if they are genuinely big in India (a globally-huge film, a tech launch everyone here is discussing, a worldwide viral moment). Do not default to cricket/Bollywood, but do not swing to the opposite extreme of obscure global trivia either.
6. **Avoid**: politics, religion, communal issues, tragedy, controversial figures, NSFW. Be conservative.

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
        content: `Pick the top ${n} trends from this week's raw list. Prioritise India-virality and recognizability above all else. You MUST return exactly ${n} picks spanning at least 3 buckets, with at most 2 sports and at most 2 tech. Return JSON.${avoidBlock}\n\nRAW TRENDS:\n${trendsBlock}`,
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
