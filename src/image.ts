import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";
import { buildBrandedImage } from "./lib/imageTemplate.js";

const CENTER_PROMPT_PREFIX =
  "Single flat vector illustration on a transparent background, centered. No text, no logos, no watermarks, no real human faces. Clean editorial style, slightly textured paper feel, muted earthy palette with one accent color. Strong silhouette suitable for a square LinkedIn graphic where it will be surrounded by bold headline text above and below.";

async function generateCenterVisual(prompt: string): Promise<Buffer | undefined> {
  try {
    const res = await openai.images.generate({
      model: config.openai.imageModel,
      prompt: `${CENTER_PROMPT_PREFIX}\n\nSubject: ${prompt}`,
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
}

export async function generateImage(input: ComposedImageInput): Promise<string> {
  let centerImage: Buffer | undefined;
  if (input.centerPrompt) {
    centerImage = await generateCenterVisual(input.centerPrompt);
  }
  const buf = await buildBrandedImage({
    hook: input.hook,
    tagline: input.tagline,
    centerImage,
  });
  return `data:image/png;base64,${buf.toString("base64")}`;
}
