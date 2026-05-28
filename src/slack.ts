import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { config, slackMode } from "./lib/config.js";
import type { DraftPost } from "./lib/types.js";

const OUT_DIR = path.resolve("out");

interface DeliveryContext {
  weekLabel: string;
  drafts: DraftPost[];
}

export async function deliverToSlack(ctx: DeliveryContext): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });

  const mode = slackMode();
  if (mode === "none") {
    console.warn("[slack] no Slack credentials — dumping to ./out only");
  }

  const parentTs = mode === "bot" ? await postParent(ctx) : await postParentWebhook(ctx);

  for (let i = 0; i < ctx.drafts.length; i++) {
    const draft = ctx.drafts[i]!;
    const idx = i + 1;
    const total = ctx.drafts.length;

    const localText = path.join(OUT_DIR, `draft-${idx}.txt`);
    const localImage = path.join(OUT_DIR, `draft-${idx}.png`);
    await writeFile(localText, draft.postText, "utf8");
    if (draft.imageDataUrl?.startsWith("data:image")) {
      const base64 = draft.imageDataUrl.split(",")[1] ?? "";
      await writeFile(localImage, Buffer.from(base64, "base64"));
    }

    const headerLine = `📌 *Draft ${idx}/${total}* — _${draft.trend.bucket}_ · *${escapeMd(draft.trend.title)}*`;
    const bodyBlock = `${headerLine}\n\n\`\`\`\n${draft.postText}\n\`\`\``;

    if (mode === "bot") {
      await uploadDraftViaBot({
        text: bodyBlock,
        imagePath: localImage,
        threadTs: parentTs,
        filename: `draft-${idx}.png`,
        title: `Draft ${idx}: ${draft.trend.title}`,
      });
    } else if (mode === "webhook") {
      await postViaWebhook(`${bodyBlock}\n\n_Image saved locally as draft-${idx}.png — pick it up from the GitHub Actions artifact._`);
    }
  }

  console.log(`[slack] delivered ${ctx.drafts.length} drafts via ${mode}`);
}

function escapeMd(s: string): string {
  return s.replace(/[`*_]/g, "");
}

async function postParent(ctx: DeliveryContext): Promise<string | undefined> {
  const text = `🚀 *mylynk.ai LinkedIn drafts — week of ${ctx.weekLabel}*\n_${ctx.drafts.length} drafts queued. Copy any you like into LinkedIn. Edit before posting._`;
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.slack.botToken}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({ channel: config.slack.channelId, text }),
  });
  const data = (await res.json()) as { ok: boolean; ts?: string; error?: string };
  if (!data.ok) throw new Error(`slack postMessage failed: ${data.error}`);
  return data.ts;
}

async function postParentWebhook(ctx: DeliveryContext): Promise<undefined> {
  const text = `🚀 *mylynk.ai LinkedIn drafts — week of ${ctx.weekLabel}*\n_${ctx.drafts.length} drafts incoming._`;
  if (!config.slack.webhookUrl) return;
  await fetch(config.slack.webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  return undefined;
}

async function postViaWebhook(text: string): Promise<void> {
  if (!config.slack.webhookUrl) return;
  await fetch(config.slack.webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}

interface UploadArgs {
  text: string;
  imagePath: string;
  threadTs?: string;
  filename: string;
  title: string;
}

// Uses Slack's files.getUploadURLExternal -> upload -> completeUploadExternal flow.
async function uploadDraftViaBot(args: UploadArgs): Promise<void> {
  const fs = await import("node:fs/promises");
  const buf = await fs.readFile(args.imagePath).catch(() => null);

  if (!buf) {
    await postChatViaBot(args.text, args.threadTs);
    return;
  }

  const step1 = await fetch("https://slack.com/api/files.getUploadURLExternal", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.slack.botToken}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ filename: args.filename, length: String(buf.byteLength) }),
  });
  const step1Data = (await step1.json()) as { ok: boolean; upload_url?: string; file_id?: string; error?: string };
  if (!step1Data.ok || !step1Data.upload_url || !step1Data.file_id) {
    throw new Error(`slack getUploadURLExternal failed: ${step1Data.error}`);
  }

  const upload = await fetch(step1Data.upload_url, {
    method: "POST",
    body: buf,
  });
  if (!upload.ok) throw new Error(`slack upload PUT failed: ${upload.status}`);

  const complete = await fetch("https://slack.com/api/files.completeUploadExternal", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.slack.botToken}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      files: [{ id: step1Data.file_id, title: args.title }],
      channel_id: config.slack.channelId,
      thread_ts: args.threadTs,
      initial_comment: args.text,
    }),
  });
  const completeData = (await complete.json()) as { ok: boolean; error?: string };
  if (!completeData.ok) throw new Error(`slack completeUploadExternal failed: ${completeData.error}`);
}

async function postChatViaBot(text: string, threadTs?: string): Promise<void> {
  await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.slack.botToken}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({ channel: config.slack.channelId, text, thread_ts: threadTs }),
  });
}
