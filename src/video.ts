import { spawn } from "node:child_process";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { DraftPost } from "./lib/types.js";

// Experimental "motion poster": turns the composed branded image into a short
// MP4 with a slow Ken Burns zoom and fade in/out. Deterministic, cheap, no
// AI-video cost. Requires `ffmpeg` on PATH (install on the server before
// enabling GENERATE_VIDEO). Failures are non-fatal — the caller catches them.

const OUT_DIR = path.resolve("out");
const DURATION = 8; // seconds
const FPS = 30;

export async function generateVideo(draft: DraftPost, idx: number): Promise<string | undefined> {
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
  console.log(`[video] wrote ${mp4Path}`);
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
