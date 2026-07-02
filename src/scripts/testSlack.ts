// Run with `npm run test:slack`. Sends a dummy draft so you can verify
// Slack delivery (bot token + channel, or webhook) is wired correctly.

import { deliverToSlack } from "../slack.js";
import type { DraftPost } from "../lib/types.js";

const dummy: DraftPost = {
  trend: {
    title: "Test trend (delivery probe)",
    source: "hackerNews",
    angle: "n/a",
    bridgeToHiring: "n/a",
    bucket: "other",
  },
  postText: "If you can see this in Slack, delivery is wired correctly. ✅",
  postTextFounder: "",
  imageHook: "Test",
  imageTagline: "Probe",
  imageCenterPrompt: "n/a",
};

deliverToSlack({ weekLabel: "test", drafts: [dummy] }).then(() => {
  console.log("done");
});
