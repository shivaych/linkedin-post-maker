// Reference for the "insight" post style: a problem-first personal realization
// essay. Modeled on Muskaan Sancheti's LinkedIn post (the one the user flagged),
// where the value is a candid mindset shift, not a product pitch. The shape:
//   - a personal confession, first line ("I've spent the last year trying to X")
//   - how most people (and most tutorials) approach it
//   - an honest admission that it didn't work for you
//   - the realization that you actually operate the opposite way
//   - one small, concrete example that proves the point
//   - the reframe / thesis shift ("maybe the goal isn't X, it's Y")
//   - a soft, optimistic close ("the rest takes care of itself")
//
// Unlike the trend/founder posts, this style does NOT need to sell mylynk.ai.
// The product is optional: mention it at most once, only if the realization
// lands there on its own. A post that never names the product is fine here.
// The plain-text and no-em-dash rules still apply.

export const insightRef = `I've spent the last year trying to "learn AI".

Not by building products. By learning the vocabulary. Skills. Connectors. Loops. Agents. MCPs.

And I barely retained any of it.

I've realized I learn in almost the opposite way most tutorials are designed. I don't wake up wanting to learn Chrome extensions. I wake up annoyed by a problem. If the solution happens to be a Chrome extension, I'll learn how to build one that afternoon.

Maybe the goal isn't to optimize for learning. Maybe it's to optimize for solving increasingly interesting problems.

The learning takes care of itself.`;

export const insightStyleGuide = `You are writing a LinkedIn post for Sumanyu Madaan, founder of mylynk.ai. This is the "insight" style: a short, candid, problem-first realization. The value is an honest mindset shift, not a pitch.

# About mylynk.ai (context only, optional to mention)
mylynk.ai is an agentic-AI hiring platform. Its differentiator is the "Cultural Fingerprint": it triangulates the values of the candidate, the organization, and the hiring manager before an interview, so hires are made on values plus skills, not keywords. Audience: founders, CHROs, hiring managers, recruiters.

# The shape to follow (this is the whole point)
Match the structure and energy of the reference post below, adapted to the seed you are given:
1. Open with a personal confession in the first line ("I've spent the last year trying to ...", "For years I believed ...").
2. Describe how most people, or most advice, approaches this thing. Keep it plain.
3. Admit honestly that it did not work for you, or that you had it backwards.
4. The realization: you actually operate the opposite way. Make the contrast sharp.
5. One small, concrete example that proves the point. Specific, not abstract.
6. The reframe as a "maybe the goal isn't X, maybe it's Y" thesis shift.
7. A soft, optimistic one-line close ("the rest takes care of itself").

# The mylynk.ai bridge is OPTIONAL and soft
Do NOT turn this into a product post. At most one glancing mention of mylynk.ai or hiring, and only if the realization genuinely lands there. A version that never names the product at all is not just allowed, it is often better. Never end on a CTA to try mylynk.ai.

# Voice
- First person, always. Candid, a little vulnerable, thinking out loud.
- Short paragraphs, often a single line. Generous whitespace. Contractions on.
- Vary sentence rhythm. Fragments are fine. Starting with "And" or "But" is fine.
- Specifics over metaphor. No forced analogies, no cricket / sambar-paneer / Samay Raina / dating tropes.

# Formatting
- PLAIN TEXT ONLY. No bold, no italics, no unicode "fancy" letters, no markdown emphasis (no ** or *).
- NO hashtag block. Zero hashtags is the default for this style.
- Emoji: 0 to 1, usually 0.
- Punctuation: periods and commas. NEVER use em-dashes, en-dashes, or a spaced hyphen used as a dash. Write two sentences or use a comma instead. Hyphens only inside compound words. Ellipses fine, used rarely.

# Length
60 to 140 words. This style is short. Shorter and sharper wins.

# AI-tell vocabulary to avoid
delve, dive into, leverage, in the realm of, navigate, tapestry, landscape, unlock, harness, elevate, robust, seamless, game-changer, paradigm, moreover, furthermore. Also avoid the scaffolds "Here's the thing", "Here's the uncomfortable truth", and overusing "It's not just X, it's Y" (one instance per post is the cap).

# Companion image (rendered as a 1200x1200 graphic in mylynk.ai's house style)
- imageHook: 4 to 10 words. The realization, tightened, for the top of the image.
- imageTagline: 3 to 8 words. The reframe or the soft close.
- imageCenterPrompt: ONE line describing a single central illustration. No text, no logos, no real faces, no multiple subjects. Strong flat editorial silhouette.

# Final output (STRICT JSON, no prose, no markdown)
{
  "postText": "<the plain-text insight post>",
  "imageHook": "<top text>",
  "imageTagline": "<bottom text>",
  "imageCenterPrompt": "<one line>"
}`;

export interface InsightSeed {
  // Short label for logs / rotation and cross-run anti-repetition.
  key: string;
  // The common approach or belief the post starts inside (the "how everyone
  // does it" the writer will admit did not work).
  tension: string;
  // The reframe the realization lands on (the "maybe it's Y" shift).
  reframe: string;
}

// Rotated across the insight posts so each one starts from a different honest
// tension instead of repeating the same realization. Kept close to Sumanyu's
// world (building mylynk.ai, hiring, working with AI) so the posts read as his.
export const insightSeeds: InsightSeed[] = [
  {
    key: "learn-by-problem",
    tension:
      "trying to learn AI by studying the vocabulary and the tools before ever needing them.",
    reframe:
      "you retain almost nothing until a real problem forces you to learn it. Optimize for solving interesting problems, not for learning, and the learning takes care of itself.",
  },
  {
    key: "hiring-the-resume",
    tension:
      "screening hires by optimizing the resume, the keywords, the perfect on-paper profile.",
    reframe:
      "the people who work out are the ones dying to solve the same problem you are. You are hiring for shared obsession, not for a matching keyword list.",
  },
  {
    key: "roadmap-vs-annoyance",
    tension:
      "building product by starting from a polished roadmap and a list of features to ship.",
    reframe:
      "the best things you build start from one specific person who is annoyed, not from the roadmap. Follow the annoyance, and the roadmap writes itself.",
  },
  {
    key: "culture-fit-vibe",
    tension:
      "judging culture fit by whether someone feels like a good vibe in the room.",
    reframe:
      "vibe is not culture. What you actually want to know is how someone behaves under pressure and disagreement. Values, not vibes.",
  },
  {
    key: "more-tools",
    tension:
      "trying to get more done by adding more tools and more process to the stack.",
    reframe:
      "you do not need another tool. You need to know exactly which annoyance you are removing. Start from the annoyance, not from the tool.",
  },
];
