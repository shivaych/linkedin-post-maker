import { config } from "./lib/config.js";
import { scoutTrends } from "./trends/scout.js";
import { rankTrends } from "./ranker.js";
import { writePost } from "./writer.js";
import { generateImage } from "./image.js";
import { deliverToSlack } from "./slack.js";
import type { DraftPost } from "./lib/types.js";

function weekLabel(): string {
  return new Date().toISOString().slice(0, 10);
}

async function main(): Promise<void> {
  console.log(`[run] starting week of ${weekLabel()} · target ${config.postsPerRun} drafts`);

  const raw = await scoutTrends();
  if (raw.length === 0) {
    throw new Error("No trends scouted — check Reddit/YouTube credentials.");
  }

  const ranked = await rankTrends(raw, config.postsPerRun);
  if (ranked.length === 0) {
    throw new Error("Ranker returned 0 picks — check the model output.");
  }

  const drafts: DraftPost[] = [];
  for (let i = 0; i < ranked.length; i++) {
    const trend = ranked[i]!;
    console.log(`[run] writing draft ${i + 1}/${ranked.length}: ${trend.title}`);
    try {
      const draft = await writePost(trend);
      try {
        draft.imageDataUrl = await generateImage({
          hook: draft.imageHook,
          tagline: draft.imageTagline,
          centerPrompt: draft.imageCenterPrompt,
        });
      } catch (err) {
        console.warn(`[run] image build failed for "${trend.title}":`, (err as Error).message);
      }
      drafts.push(draft);
    } catch (err) {
      console.error(`[run] draft failed for "${trend.title}":`, (err as Error).message);
    }
  }

  if (drafts.length === 0) {
    throw new Error("No drafts generated successfully.");
  }

  if (config.dryRun) {
    console.log("[run] DRY_RUN=true — skipping Slack");
    const { writeFile, mkdir } = await import("node:fs/promises");
    const path = await import("node:path");
    await mkdir("out", { recursive: true });
    for (let i = 0; i < drafts.length; i++) {
      const d = drafts[i]!;
      await writeFile(path.join("out", `draft-${i + 1}.txt`), d.postText, "utf8");
      if (d.imageDataUrl?.startsWith("data:image")) {
        const b64 = d.imageDataUrl.split(",")[1] ?? "";
        await writeFile(path.join("out", `draft-${i + 1}.png`), Buffer.from(b64, "base64"));
      }
    }
    console.log(`[run] wrote ${drafts.length} drafts to ./out`);
    return;
  }

  await deliverToSlack({ weekLabel: weekLabel(), drafts });
  console.log(`[run] done · ${drafts.length} drafts delivered`);
}

main().catch((err) => {
  console.error("[run] fatal:", err);
  process.exit(1);
});
