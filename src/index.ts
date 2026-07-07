import { config, trendsNeeded, postsPerRun } from "./lib/config.js";
import { scoutTrends } from "./trends/scout.js";
import { rankTrends } from "./ranker.js";
import { writeTrendPost, writeDottrPost, writeInsightPost } from "./writer.js";
import { generateImage } from "./image.js";
import { generateVideo } from "./video.js";
import { deliverToSlack } from "./slack.js";
import { recentThemes, appendHistory } from "./lib/history.js";
import { showcaseAngles } from "./voice/dottrRefs.js";
import { insightSeeds } from "./voice/insightRefs.js";
import type { DraftPost, PostType, RankedTrend } from "./lib/types.js";

function weekLabel(): string {
  return new Date().toISOString().slice(0, 10);
}

// Whole days since epoch, used to rotate which showcase angles lead each week.
function weekOffset(): number {
  return Math.floor(Date.now() / 86_400_000 / 7);
}

// A single unit of work: which style to write, and (for trend/founder) which
// ranked trend seeds it.
interface PlanItem {
  postType: PostType;
  trend?: RankedTrend;
}

// Build the weekly mix: config.mix.trend trend posts, then config.mix.founder
// founder posts (each seeded by a ranked trend), then config.mix.dottr dottr
// showcases (rotated through the showcase angles).
function buildPlan(ranked: RankedTrend[]): PlanItem[] {
  const plan: PlanItem[] = [];
  let t = 0;
  for (let i = 0; i < config.mix.trend && t < ranked.length; i++) {
    plan.push({ postType: "trend", trend: ranked[t++]! });
  }
  for (let i = 0; i < config.mix.founder && t < ranked.length; i++) {
    plan.push({ postType: "founder", trend: ranked[t++]! });
  }
  for (let i = 0; i < config.mix.dottr; i++) {
    plan.push({ postType: "dottr" });
  }
  for (let i = 0; i < config.mix.insight; i++) {
    plan.push({ postType: "insight" });
  }
  return plan;
}

async function main(): Promise<void> {
  console.log(
    `[run] starting week of ${weekLabel()} · mix ${config.mix.trend} trend + ${config.mix.founder} founder + ${config.mix.dottr} dottr + ${config.mix.insight} insight = ${postsPerRun}`
  );

  const raw = await scoutTrends();
  if (raw.length === 0) {
    throw new Error("No trends scouted — check Reddit/YouTube credentials.");
  }

  const avoid = await recentThemes(config.historyWeeks);
  if (avoid.length) console.log(`[run] avoiding ${avoid.length} recent themes`);

  const ranked = await rankTrends(raw, trendsNeeded, avoid);
  if (ranked.length === 0 && trendsNeeded > 0) {
    throw new Error("Ranker returned 0 picks — check the model output.");
  }

  const plan = buildPlan(ranked);
  const drafts: DraftPost[] = [];
  let dottrSeen = 0;
  let insightSeen = 0;

  for (let i = 0; i < plan.length; i++) {
    const item = plan[i]!;
    const label =
      item.postType === "dottr"
        ? `dottr showcase`
        : item.postType === "insight"
          ? `insight essay`
          : `${item.postType}: ${item.trend!.title}`;
    console.log(`[run] writing draft ${i + 1}/${plan.length} (${label})`);
    try {
      let draft: DraftPost;
      if (item.postType === "dottr") {
        const angle = showcaseAngles[(weekOffset() * config.mix.dottr + dottrSeen++) % showcaseAngles.length]!;
        draft = await writeDottrPost(angle);
      } else if (item.postType === "insight") {
        const seed = insightSeeds[(weekOffset() * config.mix.insight + insightSeen++) % insightSeeds.length]!;
        draft = await writeInsightPost(seed);
      } else {
        draft = await writeTrendPost(item.trend!, item.postType);
      }

      try {
        draft.imageDataUrl = await generateImage({
          hook: draft.imageHook,
          tagline: draft.imageTagline,
          centerPrompt: draft.imageCenterPrompt,
          seed: i,
        });
      } catch (err) {
        console.warn(`[run] image build failed for draft ${i + 1}:`, (err as Error).message);
      }

      // Only the dottr showcases carry a video.
      if (item.postType === "dottr" && config.videoMode !== "none") {
        try {
          draft.videoPath = await generateVideo(draft, i + 1);
        } catch (err) {
          console.warn(`[run] video build failed for draft ${i + 1}:`, (err as Error).message);
        }
      }

      drafts.push(draft);
    } catch (err) {
      console.error(`[run] draft failed (${label}):`, (err as Error).message);
    }
  }

  if (drafts.length === 0) {
    throw new Error("No drafts generated successfully.");
  }

  // Record this week's trend-backed picks so next week's ranker avoids them.
  // Dottr showcases and insight essays use synthetic themes, so skip them here.
  const usedTrends = drafts
    .filter((d) => d.postType === "trend" || d.postType === "founder")
    .map((d) => d.trend);
  if (usedTrends.length) {
    await appendHistory(weekLabel(), usedTrends, config.historyWeeks);
  }

  if (config.dryRun) {
    console.log("[run] DRY_RUN=true — skipping Slack");
    const { writeFile, mkdir } = await import("node:fs/promises");
    const path = await import("node:path");
    await mkdir("out", { recursive: true });
    for (let i = 0; i < drafts.length; i++) {
      const d = drafts[i]!;
      const head = `[${d.postType ?? "post"}] ${d.trend.title}\n\n`;
      await writeFile(path.join("out", `draft-${i + 1}.txt`), head + d.postText + "\n", "utf8");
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
