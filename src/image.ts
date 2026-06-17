import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import { buildBrandedImage, pickTemplate } from "./lib/imageTemplate.js";

// Art-direction variants rotated per post so illustrations don't all look the
// same. Each keeps a transparent background and strong central silhouette so it
// composites cleanly onto any template palette.
const STYLES: string[] = [
  "Clean flat vector illustration, bold shapes, muted earthy palette with one accent color, subtle paper grain.",
  "Bold editorial illustration, thick confident outlines, limited 3-color palette, slightly retro print feel.",
  "Isometric illustration, geometric, soft shadows, restrained palette, modern and crisp.",
  "Minimal single-line continuous line-art illustration, elegant and sparse, one accent color.",
  "Risograph-style illustration, grainy texture, two overlapping spot colors, playful.",
  "Paper-cut collage style illustration, layered shapes, warm tactile palette.",
];

const PROMPT_RULES =
  "Single centered illustration on a transparent background. No text, no logos, no watermarks, no real human faces, no multiple disjoint subjects. Strong silhouette suitable for a square LinkedIn graphic where bold headline text sits above and below.";

function buildCenterPrompt(subject: string, seed: number): string {
  const style = STYLES[Math.abs(seed) % STYLES.length]!;
  return `${style}\n${PROMPT_RULES}\n\nSubject: ${subject}`;
}

async function generateCenterVisual(prompt: string): Promise<Buffer | undefined> {
  try {
    const res = await openai.images.generate({
      model: config.openai.imageModel,
      prompt,
      size: "1024x1024",
      background: "transparent",
      n: 1,
    });
    const item = res.data?.[0];
    if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
    if (item?.url) {
      const r = await fetch(item.url);
      return Buffer.from(await r.arrayBuffer());
    }
    return undefined;
  } catch (err) {
    console.warn(`[image] center visual generation failed:`, (err as Error).message);
    return undefined;
  }
}

export interface ComposedImageInput {
  hook: string;
  tagline: string;
  centerPrompt?: string;
  seed?: number; // rotates template + illustration style; defaults to 0
}

export async function generateImage(input: ComposedImageInput): Promise<string> {
  const seed = input.seed ?? 0;
  let centerImage: Buffer | undefined;
  if (input.centerPrompt) {
    centerImage = await generateCenterVisual(buildCenterPrompt(input.centerPrompt, seed));
  }
  const buf = await buildBrandedImage({
    hook: input.hook,
    tagline: input.tagline,
    centerImage,
    template: pickTemplate(seed),
  });
  return `data:image/png;base64,${buf.toString("base64")}`;
}
