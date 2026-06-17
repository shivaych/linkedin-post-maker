import sharp from "sharp";
import path from "node:path";
import { readFile } from "node:fs/promises";

// 1:1 LinkedIn-friendly square. Multiple branded templates (palette + font
// pairing + accent treatment) so a batch of 10 posts doesn't look identical.
// The original house style (cream paper, heavy serif, centered illustration,
// logo at bottom) is preserved as the first template.

const CANVAS = 1200;

// Font stacks include Linux fallbacks so the look survives on the server.
// On a stock Linux box install `fonts-liberation` + `fonts-dejavu` (or Noto)
// so Liberation/DejaVu resolve; otherwise librsvg substitutes a default and
// the typography drifts. Georgia/Arial cover Windows/local dev.
const SERIF = "Georgia, 'Liberation Serif', 'DejaVu Serif', 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Arial, 'Liberation Sans', 'DejaVu Sans', sans-serif";

export interface Template {
  name: string;
  bg: string;
  text: string;
  accent: string;
  hookFont: string;
  taglineFont: string;
  accentRule: boolean; // short accent bar under the hook + above the tagline
}

// Palette + treatment variants. Mix of light-on-dark and dark-on-light, serif
// and sans hooks. All keep the brand-warm feel.
export const TEMPLATES: Template[] = [
  { name: "cream-classic", bg: "#FBF5E1", text: "#1a1a1a", accent: "#C2410C", hookFont: SERIF, taglineFont: SERIF, accentRule: false },
  { name: "cream-sans", bg: "#F7F2E7", text: "#161616", accent: "#0E7490", hookFont: SANS, taglineFont: SANS, accentRule: true },
  { name: "navy", bg: "#13233A", text: "#F4ECD8", accent: "#E2A03F", hookFont: SERIF, taglineFont: SANS, accentRule: true },
  { name: "forest", bg: "#1C2B23", text: "#F1E9D9", accent: "#D08C3F", hookFont: SERIF, taglineFont: SERIF, accentRule: true },
  { name: "plum", bg: "#2A1B2E", text: "#F3E7DC", accent: "#E08D79", hookFont: SANS, taglineFont: SERIF, accentRule: false },
  { name: "terracotta", bg: "#F0E2D0", text: "#2A1A12", accent: "#A8421F", hookFont: SERIF, taglineFont: SANS, accentRule: true },
];

export function pickTemplate(seed: number): Template {
  return TEMPLATES[Math.abs(seed) % TEMPLATES.length]!;
}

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
  template: Template;
}

function textSvg({ hook, tagline, template }: TextSvgOpts): string {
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

  // Optional accent rules: a short bar just below the hook block and just above
  // the tagline block.
  let rules = "";
  if (template.accentRule) {
    const hookRuleY = hookY0 + hookBlockHeight + 28;
    const taglineRuleY = taglineY0 - 22;
    const barW = 120;
    const x = (CANVAS - barW) / 2;
    rules =
      `<rect x="${x}" y="${hookRuleY}" width="${barW}" height="6" rx="3" fill="${template.accent}"/>` +
      `<rect x="${x}" y="${taglineRuleY}" width="${barW}" height="6" rx="3" fill="${template.accent}"/>`;
  }

  return `<svg width="${CANVAS}" height="${CANVAS}" xmlns="http://www.w3.org/2000/svg">
  <style>
    .hook { font-family: ${template.hookFont}; font-weight: 700; font-size: ${hookFontSize}px; fill: ${template.text}; }
    .tagline { font-family: ${template.taglineFont}; font-weight: 700; font-size: ${taglineFontSize}px; fill: ${template.text}; }
  </style>
  ${rules}
  <text text-anchor="middle" class="hook">${hookTspans}</text>
  <text text-anchor="middle" class="tagline">${taglineTspans}</text>
</svg>`;
}

export interface BuildImageOpts {
  hook: string;
  tagline: string;
  centerImage?: Buffer; // PNG buffer; will be resized to ~620px
  template?: Template; // defaults to the classic cream template
}

export async function buildBrandedImage(opts: BuildImageOpts): Promise<Buffer> {
  const template = opts.template ?? TEMPLATES[0]!;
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

  composites.push({ input: Buffer.from(textSvg({ hook: opts.hook, tagline: opts.tagline, template })), top: 0, left: 0 });
  composites.push({ input: logo, top: logoTop, left: logoLeft });

  return sharp({
    create: {
      width: CANVAS,
      height: CANVAS,
      channels: 4,
      background: template.bg,
    },
  })
    .composite(composites)
    .png()
    .toBuffer();
}
