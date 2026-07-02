import { spawn } from "node:child_process";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { config } from "./lib/config.js";
import type { DraftPost } from "./lib/types.js";

// Companion video for the dottr showcase posts. Two modes (config.videoMode):
//   "poster" - free, deterministic ffmpeg Ken Burns motion poster built from
//              the composed branded still. Requires `ffmpeg` on PATH.
//   "sora"   - OpenAI Sora cinematic clip. Costs money per clip.
// Failures are non-fatal: the caller catches them and the post still ships
// without a video.

const OUT_DIR = path.resolve("out");
const DURATION = 8; // seconds (poster)
const FPS = 30;
const API = "https://api.openai.com/v1";

export async function generateVideo(draft: DraftPost, idx: number): Promise<string | undefined> {
  if (config.videoMode === "none") return undefined;
  if (config.videoMode === "sora") return generateSoraVideo(draft, idx);
  return generatePosterVideo(draft, idx);
}

// --- Ken Burns motion poster (ffmpeg) -------------------------------------

async function generatePosterVideo(draft: DraftPost, idx: number): Promise<string | undefined> {
  if (!draft.imageDataUrl?.startsWith("data:image")) {
    return undefined; // nothing to animate without a composed image
  }
  await mkdir(OUT_DIR, { recursive: true });
  const pngPath = path.join(OUT_DIR, `draft-${idx}.png`);
  const mp4Path = path.join(OUT_DIR, `draft-${idx}.mp4`);
  const base64 = draft.imageDataUrl.split(",")[1] ?? "";
  await writeFile(pngPath, Buffer.from(base64, "base64"));

  const frames = DURATION * FPS;
  // Upscale first so the zoompan increments land on whole pixels (avoids the
  // jittery single-still Ken Burns artifact), then render back to 1200x1200.
  const filter = [
    "scale=3600:-1",
    `zoompan=z='min(zoom+0.0009,1.18)':d=${frames}:s=1200x1200:fps=${FPS}`,
    "format=yuv420p",
    "fade=t=in:st=0:d=0.6",
    `fade=t=out:st=${(DURATION - 0.6).toFixed(2)}:d=0.6`,
  ].join(",");

  const args = [
    "-y",
    "-loop", "1",
    "-i", pngPath,
    "-t", String(DURATION),
    "-vf", filter,
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    mp4Path,
  ];

  await runFfmpeg(args);
  console.log(`[video] wrote ${mp4Path} (poster)`);
  return mp4Path;
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    ff.stderr.on("data", (d) => (stderr += d.toString()));
    ff.on("error", (err) => reject(new Error(`ffmpeg not available: ${err.message}`)));
    ff.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited ${code}: ${stderr.slice(-400)}`));
    });
  });
}

// --- Sora cinematic clip (OpenAI) -----------------------------------------

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function soraPrompt(draft: DraftPost): string {
  const subject = draft.imageCenterPrompt || "an abstract glowing fingerprint of light, slowly rotating";
  return `A cinematic, high-production short brand film with a premium tech mood: photoreal CGI blended with dreamlike volumetric light, dynamic camera, dramatic depth of field. Central subject: ${subject}. Warm gold, deep teal, and electric magenta accents on a clean background. Calm, hopeful, alive. No text, no logos, no recognizable real faces.`;
}

async function generateSoraVideo(draft: DraftPost, idx: number): Promise<string | undefined> {
  await mkdir(OUT_DIR, { recursive: true });
  const mp4Path = path.join(OUT_DIR, `draft-${idx}.mp4`);
  const auth = { Authorization: `Bearer ${config.openai.apiKey}` };

  console.log(`[video] creating Sora ${config.soraModel} ${config.soraSize} ${config.soraSeconds}s for draft ${idx} …`);
  const createRes = await fetch(`${API}/videos`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: config.soraModel,
      prompt: soraPrompt(draft),
      seconds: config.soraSeconds,
      size: config.soraSize,
    }),
  });
  const created = (await createRes.json()) as { id?: string; status?: string; error?: { message: string } };
  if (!createRes.ok || !created.id) {
    throw new Error(`sora create failed: ${created.error?.message ?? JSON.stringify(created)}`);
  }
  const id = created.id;

  let status = created.status ?? "queued";
  for (let i = 0; i < 120 && status !== "completed" && status !== "failed"; i++) {
    await sleep(5000);
    const pollRes = await fetch(`${API}/videos/${id}`, { headers: auth });
    const job = (await pollRes.json()) as { status?: string; progress?: number; error?: { message: string } };
    status = job.status ?? status;
    process.stdout.write(`\r[video] sora ${id} ${status} ${job.progress ?? 0}%   `);
    if (job.error) throw new Error(`sora job error: ${job.error.message}`);
  }
  process.stdout.write("\n");
  if (status !== "completed") throw new Error(`sora job ended status=${status}`);

  const contentRes = await fetch(`${API}/videos/${id}/content`, { headers: auth });
  if (!contentRes.ok) throw new Error(`sora download failed: HTTP ${contentRes.status}`);
  const buf = Buffer.from(await contentRes.arrayBuffer());
  await writeFile(mp4Path, buf);
  console.log(`[video] wrote ${mp4Path} (sora, ${(buf.byteLength / 1024).toFixed(0)} KB)`);
  return mp4Path;
}
