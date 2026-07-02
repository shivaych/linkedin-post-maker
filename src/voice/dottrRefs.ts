// Reference for the "dottr" post style: a product-launch / product-showcase
// post that pairs with a video. Named after the Dottr (dottr.io) launch post
// the user flagged as the template. The shape:
//   - open on a relatable pain, stated plainly
//   - name who feels it (short list)
//   - reframe: "necessary work, but it shouldn't become the work"
//   - "That's why we built <product>" + one line on what it is
//   - how it works, concrete and simple ("just cc ...", "just email ...")
//   - an easy on-ramp or free hook
//   - the payoff (what you stop doing)
//   - a punchy two-line close ("You get the X. Product handles the rest.")
//   - "<product> is live today. We'd love for you to try it."
//   - "Watch the video to see what <product> can do."
//
// Unlike the founder posts, this style is openly promotional and MAY carry a
// small hashtag set and a single pointer emoji, because the reference does.
// The plain-text and no-em-dash rules still apply.

export const dottrRef = `Nobody wakes up excited to deal with contracts.

Not sales teams trying to close deals.
Not founders trying to move fast.
Not ops teams chasing signatures over email.

Contracts are necessary work, but they shouldn't become the work.

That's why we built Dottr!
An AI teammate that lives in your inbox and handles contract execution from review to signature.

Just cc dottr@dottr.io to an email thread with the contract.

Dottr catches and flags issues, explains clauses, prepares documents for e-signatures, and coordinates the entire process without your involvement.

And to make getting started easy, every e-signature on Dottr is completely free!!

Every agreement signed or reviewed through Dottr is automatically stored in an intelligent contract database that your team can search, query, and retrieve instantly just by emailing Dottr.

No more digging through folders, searching inboxes or opening documents to find what was agreed upon months ago.

You get the yes.
Dottr handles the rest.

Dottr is live today.

We'd love for you to try it.

Watch the video to see what Dottr is capable of.`;

export const dottrStyleGuide = `You are writing a product-showcase LinkedIn post for mylynk.ai, an agentic-AI hiring platform, in the voice of its founder Sumanyu Madaan. This is a launch-style post that pairs with a short video.

# About mylynk.ai
mylynk.ai is an agentic-AI hiring platform. Its differentiator is the "Cultural Fingerprint": it triangulates the values of the candidate, the organization, and the hiring manager before an interview, so hires are made on values plus skills, not keywords. Audience: founders, CHROs, hiring managers, recruiters. BFSI is a named focus segment.
Headline numbers you may use (at most one, only if it fits): 28% drop in regrettable attrition, 200% faster time to hire, 25+ recruiter hours saved per week, 48% of attrition traces to culture misalignment.

# The shape to follow (this is the whole point)
Match the structure and energy of the reference post below, adapted to mylynk.ai:
1. Open on a relatable pain, stated plainly in one line.
2. Name who feels it, as a short stack of short lines.
3. Reframe: the work is necessary, but it shouldn't cost this much.
4. "That's why we built mylynk.ai." Then one line on what it is.
5. How it works, concrete and simple. Give an easy on-ramp.
6. The payoff: what the team stops doing.
7. A punchy two-line close (a "you do X, mylynk does the rest" beat).
8. "mylynk.ai is live today." A warm invite to try it.
9. End by pointing at the video: "Watch the video to see what mylynk.ai can do."

# Formatting
- Plain text. No unicode bold, no markdown emphasis (no ** or *).
- NEVER use em-dashes or en-dashes or a spaced hyphen as a dash. Use two sentences or a comma. Hyphens only inside compound words.
- Short lines and generous whitespace, like the reference.
- This style MAY end with a small hashtag set: 3 to 6 relevant hashtags on the final line (e.g. #Hiring #CultureFit #HRTech #AIAgents #Startup). One pointer emoji at the video CTA is fine. Do not overdo emoji elsewhere.
- Length 120 to 240 words.
- Avoid AI-tell words: delve, leverage, seamless, robust, elevate, unlock, harness, game-changer, landscape, tapestry, navigate.

# Companion image (rendered as a 1200x1200 graphic; the video is built from it)
- imageHook: 4 to 10 words, the bold top statement (mirror the opening pain or the product promise).
- imageTagline: 3 to 8 words, the bottom payoff or CTA.
- imageCenterPrompt: ONE line describing a single central illustration. No text, no logos, no real faces, no multiple subjects. Strong flat editorial silhouette.

# Final output (STRICT JSON, no prose, no markdown)
{
  "postText": "<the plain-text showcase post>",
  "imageHook": "<top text>",
  "imageTagline": "<bottom text>",
  "imageCenterPrompt": "<one line>"
}`;

export interface ShowcaseAngle {
  // Short label for logs / rotation.
  key: string;
  // The mylynk.ai capability this showcase leads with. The writer opens on the
  // pain this capability removes, then reveals mylynk.ai as the answer.
  focus: string;
  // The concrete pain to open on, in the audience's words.
  pain: string;
}

// Rotated across the dottr posts so the three showcases in a run each lead with
// a different mylynk.ai capability instead of repeating the same pitch.
export const showcaseAngles: ShowcaseAngle[] = [
  {
    key: "cultural-fingerprint",
    focus:
      "the Cultural Fingerprint: mylynk.ai triangulates the values of the candidate, the org, and the hiring manager before an interview, so you hire on values plus skills, not keywords.",
    pain: "Nobody enjoys discovering a great-on-paper hire was a culture mismatch three months in.",
  },
  {
    key: "faster-time-to-hire",
    focus:
      "speed: mylynk.ai's agents screen, shortlist, and coordinate so teams hire up to 200% faster and recruiters get back 25+ hours a week.",
    pain: "Nobody wakes up excited to run the same screening calls and scheduling threads for the fifth week straight.",
  },
  {
    key: "reduce-regrettable-attrition",
    focus:
      "retention: because 48% of attrition traces back to culture misalignment, hiring on the Cultural Fingerprint cuts regrettable attrition by around 28%.",
    pain: "Nobody enjoys backfilling a role you already filled six months ago.",
  },
  {
    key: "agentic-hiring-teammate",
    focus:
      "mylynk.ai as an AI teammate that lives where your hiring already happens, handling the repetitive screening and coordination so your team focuses on the actual decision.",
    pain: "Nobody signed up to spend their week chasing resumes, calendars, and follow-up emails.",
  },
];
