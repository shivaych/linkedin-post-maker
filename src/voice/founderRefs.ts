// Reference posts from founders whose voice we want to emulate:
// Nipun Mehra (Neoflo), Saurabh Jain (Stable Money), Mukund Jha (Emergent),
// Surojit Chatterjee (Ema). Pulled verbatim from their LinkedIn (2023-2026).
//
// These REPLACE the old Sumanyu few-shots for voice. The point of the rework:
// plain text, no unicode bold, no hashtag blocks, no forced pop-culture memes.
// First-person, candid, build-in-public. A real number / decision / lesson,
// product woven in as the natural payoff, soft human close. Match THIS, not the
// old template. (Old posts kept in pastPosts.ts only for historical reference.)

export interface FounderRef {
  author: string; // who wrote it (for the model's context, not for output)
  text: string;
}

export const founderRefs: FounderRef[] = [
  {
    author: "Surojit Chatterjee, CEO of Ema",
    text: `At Ema we've scaled to ~100 employees without a traditional HR team. How? We let agentic AI handle HR ops, with speed, accuracy, and at scale.

Instead of hiring people to answer repetitive questions about policies, documents, and approvals, we use Ema's AI Employee:

- It answers HR and policy questions right inside Slack, Teams, or whatever app the team already lives in
- It files vacation requests, processes reimbursements, and updates records on its own
- It frees HR managers to focus on strategy, culture, and leadership, not admin work

It's not only HR. We run the same AI Employees across sales and ops. This is the future of enterprise AI: agents handling the high-volume, repetitive work so people can focus on what actually matters.`,
  },
  {
    author: "Saurabh Jain, co-founder of Stable Money",
    text: `Throughout our childhood we were taught to write lengthy answers. Now you get a few moments to hold someone's attention.

When we were building Stable Money, we heard plenty of advice. "Sell hard." "Make it clickbaity."

We went the other way. On the first screen a user sees, we didn't build a fancy animation to dress up the message. We just said it, plainly.

Clarity beats cleverness almost every time. Great job, Manikantha.`,
  },
  {
    author: "Nipun Mehra, founder of Neoflo (ex-Ula)",
    text: `Had the privilege of sharing "founder life" with a room of early-stage founders this week.

I talked about the journey from Stanford to founding Ula, and now building Neoflo.

Scaling up is hard. Scaling down is even harder, and far more emotionally involved than the fleeting thrill of a new high. The thing nobody warns you about is how much resilience the long game asks for. Physical and mental health matter equally.

I'm grateful to my family, friends, colleagues, my coach, and my peers who keep me steady through the roller coaster. Every founder needs a support system. Invest in yours today.`,
  },
  {
    author: "Mukund Jha, CEO of Emergent",
    text: `We just crossed $10M ARR.

A small team, building fast, shipping every single day. I'm proud of what we've pulled off and even more excited about what's next.

The shift happening in software creation right now is real. The barrier between an idea and a working product is collapsing. We get to build at the center of that.

Grateful to the team and to everyone who bet on us early. We're just getting started.`,
  },
  {
    author: "Saurabh Jain, co-founder of Stable Money",
    text: `On 13th September 2023, we formally launched Stable Money.

There's no word for it other than gratitude. To our panelists, to the people who flew in, to the customers who took time out to join us, in person and online, thank you.

This is day one, not a finish line. We're just getting started, and there's an announcement coming that I can't wait to share.`,
  },
];
