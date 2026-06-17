// Renders every branded image template without calling any AI APIs.
// Useful for checking layout/typography/palette changes locally before paying
// for image gen. Output: out/template-preview-<name>.png

import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { buildBrandedImage, TEMPLATES } from "../lib/imageTemplate.js";

const SAMPLES = [
  { hook: "Some players save matches. Some save the season.", tagline: "Hire for the season!" },
  { hook: "Have you ever tried paneer with sambar?", tagline: "No more sambar-paneer hires." },
  { hook: "Everyone's adding AI to hiring.", tagline: "Very few are changing how hiring works." },
];

const OUT = path.resolve("out");

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  for (let i = 0; i < TEMPLATES.length; i++) {
    const template = TEMPLATES[i]!;
    const s = SAMPLES[i % SAMPLES.length]!;
    const buf = await buildBrandedImage({ hook: s.hook, tagline: s.tagline, template });
    const file = path.join(OUT, `template-preview-${template.name}.png`);
    await writeFile(file, buf);
    console.log(`wrote ${file}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
