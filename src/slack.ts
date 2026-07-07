import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { config, slackMode } from "./lib/config.js";
import { uploadPng } from "./lib/imageHost.js";
import type { DraftPost, PostType } from "./lib/types.js";

const OUT_DIR = path.resolve("out");

// Human-friendly tag for the draft header so the mix is easy to skim.
const POST_TYPE_LABEL: Record<PostType, string> = {
  trend: "trend",
  founder: "founder",
  dottr: "showcase + video",
  insight: "insight",
};

function draftHeader(draft: DraftPost, idx: number, total: number, weekLabel: string): string {
  const kind = draft.postType ? POST_TYPE_LABEL[draft.postType] : draft.trend.bucket;
  return `📌 *Draft ${idx}/${total}* — _${kind}_ · *${escapeText(draft.trend.title)}*  ·  _week of ${weekLabel}_`;
}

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
    const combinedText = draft.postTextFounder
      ? `=== Version A · trend ===\n\n${draft.postText}\n\n\n=== Version B · founder ===\n\n${draft.postTextFounder}\n`
      : draft.postText;
    await writeFile(localText, combinedText, "utf8");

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
      await sendViaBot({
        draft,
        idx,
        total,
        weekLabel: ctx.weekLabel,
        imageLocalPath: imageBuffer ? localImage : undefined,
        videoLocalPath: draft.videoPath,
      });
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

  const header = draftHeader(draft, idx, total, weekLabel);
  const textBlocks: unknown[] = [
    { type: "section", text: { type: "mrkdwn", text: header } },
  ];
  if (draft.postTextFounder) {
    textBlocks.push(
      { type: "section", text: { type: "mrkdwn", text: "*Version A · trend*\n```\n" + draft.postText + "\n```" } },
      { type: "section", text: { type: "mrkdwn", text: "*Version B · founder*\n```\n" + draft.postTextFounder + "\n```" } },
    );
  } else {
    textBlocks.push({ type: "section", text: { type: "mrkdwn", text: "```\n" + draft.postText + "\n```" } });
  }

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
  videoLocalPath?: string;
}

async function sendViaBot({ draft, idx, total, weekLabel, imageLocalPath, videoLocalPath }: BotSendArgs): Promise<void> {
  const header = draftHeader(draft, idx, total, weekLabel);
  const text = draft.postTextFounder
    ? `${header}\n\n*Version A · trend*\n\`\`\`\n${draft.postText}\n\`\`\`\n\n*Version B · founder*\n\`\`\`\n${draft.postTextFounder}\n\`\`\``
    : `${header}\n\n\`\`\`\n${draft.postText}\n\`\`\``;

  const fs = await import("node:fs/promises");
  const attachments: { path: string; filename: string; title: string }[] = [];
  if (imageLocalPath) attachments.push({ path: imageLocalPath, filename: `draft-${idx}.png`, title: `Draft ${idx}: ${draft.trend.title}` });
  if (videoLocalPath) attachments.push({ path: videoLocalPath, filename: `draft-${idx}.mp4`, title: `Draft ${idx} (video): ${draft.trend.title}` });

  if (attachments.length === 0) {
    await chatPostBot(text);
    return;
  }

  // Upload each file via the external-upload handshake, then complete them all
  // in one message so image + video land together under the post text.
  const fileIds: { id: string; title: string }[] = [];
  for (const att of attachments) {
    const buf = await fs.readFile(att.path);
    const step1 = await fetch("https://slack.com/api/files.getUploadURLExternal", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.slack.botToken}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ filename: att.filename, length: String(buf.byteLength) }),
    });
    const step1Data = (await step1.json()) as { ok: boolean; upload_url?: string; file_id?: string; error?: string };
    if (!step1Data.ok || !step1Data.upload_url || !step1Data.file_id) {
      console.warn(`[slack] getUploadURLExternal failed for ${att.filename}: ${step1Data.error}`);
      continue;
    }
    const upload = await fetch(step1Data.upload_url, { method: "POST", body: buf });
    if (!upload.ok) {
      console.warn(`[slack] upload PUT failed for ${att.filename}: ${upload.status}`);
      continue;
    }
    fileIds.push({ id: step1Data.file_id, title: att.title });
  }

  if (fileIds.length === 0) {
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
      files: fileIds,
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
