import { openai } from "./lib/openai.js";
import { config } from "./lib/config.js";

const BRAND_PREFIX =
  "Brand-styled square LinkedIn graphic for mylynk.ai (an AI hiring platform). Clean, modern, professional, with subtle Indian visual cues where relevant. Earthy/muted palette with one accent color. Bold typography. No real human faces. No watermarks.";

// Returns a base64 PNG data URL suitable for direct Slack upload.
export async function generateImage(prompt: string): Promise<string> {
  const finalPrompt = `${BRAND_PREFIX}\n\nScene: ${prompt}`;
  const res = await openai.images.generate({
    model: config.openai.imageModel,
    prompt: finalPrompt,
    size: "1024x1024",
    n: 1,
  });
  const item = res.data?.[0];
  if (!item) throw new Error("image: empty response");
  if (item.b64_json) return `data:image/png;base64,${item.b64_json}`;
  if (item.url) return item.url;
  throw new Error("image: response missing both url and b64_json");
}
