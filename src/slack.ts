import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { config, slackMode } from "./lib/config.js";
import { uploadPng } from "./lib/imageHost.js";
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

  for (let i = 0; i < ctx.drafts.length; i++) {
    const draft = ctx.drafts[i]!;
    const idx = i + 1;
    const total = ctx.drafts.length;

    const localText = path.join(OUT_DIR, `draft-${idx}.txt`);
    const localImage = path.join(OUT_DIR, `draft-${idx}.png`);
    await writeFile(localText, draft.postText, "utf8");

    let imageBuffer: Buffer | undefined;
    if (draft.imageDataUrl?.startsWith("data:image")) {
      const base64 = draft.imageDataUrl.split(",")[1] ?? "";
      imageBuffer = Buffer.from(base64, "base64");
      await writeFile(localImage, imageBuffer);
    }

    if (imageBuffer && mode === "webhook") {
      draft.imagePublicUrl = await uploadPng(imageBuffer, `mylynk-draft-${ctx.weekLabel}-${idx}.png`);
    }

    if (mode === "bot") {
      await sendViaBot({ draft, idx, total, weekLabel: ctx.weekLabel, imageLocalPath: imageBuffer ? localImage : undefined });
    } else if (mode === "webhook") {
      await sendViaWebhook({ draft, idx, total, weekLabel: ctx.weekLabel });
    }
  }

  console.log(`[slack] delivered ${ctx.drafts.length} drafts via ${mode}`);
}

interface SendArgs {
  draft: DraftPost;
  idx: number;
  total: number;
  weekLabel: string;
}

async function sendViaWebhook({ draft, idx, total, weekLabel }: SendArgs): Promise<void> {
  if (!config.slack.webhookUrl) return;

  const header = `📌 *Draft ${idx}/${total}* — _${draft.trend.bucket}_ · *${escapeText(draft.trend.title)}*  ·  _week of ${weekLabel}_`;
  const textBlocks: unknown[] = [
    { type: "section", text: { type: "mrkdwn", text: header } },
    { type: "section", text: { type: "mrkdwn", text: "```\n" + draft.postText + "\n```" } },
  ];

  // Try with the image block first; if Slack rejects it (e.g. invalid_blocks
  // because it can't validate the image host), fall back to text-only so the
  // post still lands instead of being dropped wholesale.
  if (draft.imagePublicUrl) {
    const blocks = [
      ...textBlocks,
      { type: "image", image_url: draft.imagePublicUrl, alt_text: `mylynk draft ${idx} image` },
    ];
    const err = await postWebhook(header, blocks);
    if (!err) return;
    console.warn(`[slack] draft ${idx} image block rejected (${err}) — retrying text-only`);
  }

  // Slack rejects catbox URLs inside an image block, but accepts the same URL
  // as a plain text link. Surface it so the PNG can be downloaded for LinkedIn.
  const imageNote = draft.imagePublicUrl
    ? `🖼️ <${draft.imagePublicUrl}|Download image (draft-${idx}.png)>`
    : `_Image saved locally as draft-${idx}.png (image hosting failed)._`;
  const blocks = [
    ...textBlocks,
    { type: "context", elements: [{ type: "mrkdwn", text: imageNote }] },
  ];
  const err = await postWebhook(header, blocks);
  if (err) console.warn(`[slack] draft ${idx} webhook delivery failed: ${err}`);
}

// Returns undefined on success, or an error string Slack returned.
async function postWebhook(text: string, blocks: unknown[]): Promise<string | undefined> {
  const res = await fetch(config.slack.webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, blocks }),
  });
  if (res.ok) return undefined;
  const body = await res.text().catch(() => "");
  return `HTTP ${res.status}${body ? ` ${body}` : ""}`;
}

interface BotSendArgs extends SendArgs {
  imageLocalPath?: string;
}

async function sendViaBot({ draft, idx, total, weekLabel, imageLocalPath }: BotSendArgs): Promise<void> {
  const header = `📌 *Draft ${idx}/${total}* — _${draft.trend.bucket}_ · *${escapeText(draft.trend.title)}*  ·  _week of ${weekLabel}_`;
  const text = `${header}\n\n\`\`\`\n${draft.postText}\n\`\`\``;

  if (!imageLocalPath) {
    await chatPostBot(text);
    return;
  }

  const fs = await import("node:fs/promises");
  const buf = await fs.readFile(imageLocalPath);

  const step1 = await fetch("https://slack.com/api/files.getUploadURLExternal", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.slack.botToken}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ filename: `draft-${idx}.png`, length: String(buf.byteLength) }),
  });
  const step1Data = (await step1.json()) as { ok: boolean; upload_url?: string; file_id?: string; error?: string };
  if (!step1Data.ok || !step1Data.upload_url || !step1Data.file_id) {
    console.warn(`[slack] getUploadURLExternal failed: ${step1Data.error}`);
    await chatPostBot(text);
    return;
  }

  const upload = await fetch(step1Data.upload_url, { method: "POST", body: buf });
  if (!upload.ok) {
    console.warn(`[slack] upload PUT failed: ${upload.status}`);
    await chatPostBot(text);
    return;
  }

  const complete = await fetch("https://slack.com/api/files.completeUploadExternal", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.slack.botToken}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      files: [{ id: step1Data.file_id, title: `Draft ${idx}: ${draft.trend.title}` }],
      channel_id: config.slack.channelId,
      initial_comment: text,
    }),
  });
  const completeData = (await complete.json()) as { ok: boolean; error?: string };
  if (!completeData.ok) console.warn(`[slack] completeUploadExternal failed: ${completeData.error}`);
}

async function chatPostBot(text: string): Promise<void> {
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.slack.botToken}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({ channel: config.slack.channelId, text }),
  });
  const data = (await res.json().catch(() => ({ ok: false, error: "bad json" }))) as {
    ok: boolean;
    error?: string;
  };
  if (!data.ok) console.warn(`[slack] chat.postMessage failed: ${data.error}`);
}

function escapeText(s: string): string {
  return s.replace(/[`*_]/g, "");
}
