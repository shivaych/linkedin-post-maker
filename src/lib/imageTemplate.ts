import sharp from "sharp";
import path from "node:path";
import { readFile } from "node:fs/promises";

// 1:1 LinkedIn-friendly square. Background and text match Sumanyu's existing
// post style (cream paper, heavy black serif/sans hook + tagline, real logo
// at bottom). See assets/logo.webp.

const CANVAS = 1200;
const BG = "#FBF5E1"; // warm cream — pulled from past mylynk.ai posts
const TEXT = "#1a1a1a";

const LOGO_PATH = path.resolve("assets", "logo.webp");
const LOGO_TARGET_WIDTH = 320;
const LOGO_BOTTOM_MARGIN = 70;

let logoCache: Buffer | null = null;
async function getLogo(): Promise<Buffer> {
  if (!logoCache) {
    const raw = await readFile(LOGO_PATH);
    logoCache = await sharp(raw).resize({ width: LOGO_TARGET_WIDTH }).png().toBuffer();
  }
  return logoCache;
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrap(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length <= maxChars) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

interface TextSvgOpts {
  hook: string;
  tagline: string;
}

function textSvg({ hook, tagline }: TextSvgOpts): string {
  const hookLines = wrap(hook, 22);
  const taglineLines = wrap(tagline, 26);

  const hookFontSize = hookLines.length >= 3 ? 56 : hookLines.length === 2 ? 64 : 72;
  const taglineFontSize = taglineLines.length >= 2 ? 48 : 54;

  const hookLineHeight = Math.round(hookFontSize * 1.22);
  const taglineLineHeight = Math.round(taglineFontSize * 1.22);

  const hookBlockHeight = hookLines.length * hookLineHeight;
  const hookY0 = Math.max(110, 230 - hookBlockHeight / 2);

  const taglineBlockHeight = taglineLines.length * taglineLineHeight;
  const taglineBottom = CANVAS - LOGO_BOTTOM_MARGIN - 110;
  const taglineY0 = taglineBottom - taglineBlockHeight;

  const hookTspans = hookLines
    .map((l, i) => `<tspan x="${CANVAS / 2}" y="${hookY0 + (i + 1) * hookLineHeight}">${xmlEscape(l)}</tspan>`)
    .join("");

  const taglineTspans = taglineLines
    .map((l, i) => `<tspan x="${CANVAS / 2}" y="${taglineY0 + (i + 1) * taglineLineHeight}">${xmlEscape(l)}</tspan>`)
    .join("");

  return `<svg width="${CANVAS}" height="${CANVAS}" xmlns="http://www.w3.org/2000/svg">
  <style>
    .hook { font-family: Georgia, 'Times New Roman', serif; font-weight: 700; font-size: ${hookFontSize}px; fill: ${TEXT}; }
    .tagline { font-family: Georgia, 'Times New Roman', serif; font-weight: 700; font-size: ${taglineFontSize}px; fill: ${TEXT}; }
  </style>
  <text text-anchor="middle" class="hook">${hookTspans}</text>
  <text text-anchor="middle" class="tagline">${taglineTspans}</text>
</svg>`;
}

export interface BuildImageOpts {
  hook: string;
  tagline: string;
  centerImage?: Buffer; // PNG buffer; will be resized to ~620px
}

export async function buildBrandedImage(opts: BuildImageOpts): Promise<Buffer> {
  const logo = await getLogo();
  const logoMeta = await sharp(logo).metadata();
  const logoLeft = Math.round((CANVAS - (logoMeta.width ?? LOGO_TARGET_WIDTH)) / 2);
  const logoTop = CANVAS - (logoMeta.height ?? 100) - LOGO_BOTTOM_MARGIN;

  const composites: sharp.OverlayOptions[] = [];

  if (opts.centerImage) {
    const CENTER_SIZE = 620;
    const center = await sharp(opts.centerImage)
      .resize(CENTER_SIZE, CENTER_SIZE, { fit: "inside", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    const centerMeta = await sharp(center).metadata();
    composites.push({
      input: center,
      top: Math.round((CANVAS - (centerMeta.height ?? CENTER_SIZE)) / 2),
      left: Math.round((CANVAS - (centerMeta.width ?? CENTER_SIZE)) / 2),
    });
  }

  composites.push({ input: Buffer.from(textSvg({ hook: opts.hook, tagline: opts.tagline })), top: 0, left: 0 });
  composites.push({ input: logo, top: logoTop, left: logoLeft });

  return sharp({
    create: {
      width: CANVAS,
      height: CANVAS,
      channels: 4,
      background: BG,
    },
  })
    .composite(composites)
    .png()
    .toBuffer();
}
