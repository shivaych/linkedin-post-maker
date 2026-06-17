import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { RankedTrend } from "./types.js";

// Cross-run anti-repetition memory. We persist the last few weeks of picks to a
// local JSON file and feed recent themes back to the ranker so it stops
// re-picking the same evergreen topics every week.
//
// Persistence is durable on the server (the file lives in the working dir
// between runs). On GitHub Actions each run is a fresh checkout so it resets —
// acceptable until the server move, which this is designed for.

const HISTORY_FILE = process.env.HISTORY_FILE || path.resolve("out", "history.json");
const DEFAULT_WEEKS = Math.max(1, Number(process.env.HISTORY_WEEKS || "4"));

export interface HistoryPick {
  title: string;
  bucket: string;
  theme?: string;
}

export interface HistoryEntry {
  week: string;
  picks: HistoryPick[];
}

export async function readHistory(): Promise<HistoryEntry[]> {
  try {
    const raw = await readFile(HISTORY_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Deduped list of recent themes + titles for the ranker to avoid.
export async function recentThemes(weeks = DEFAULT_WEEKS): Promise<string[]> {
  const hist = await readHistory();
  const recent = hist.slice(-weeks);
  const out = new Set<string>();
  for (const e of recent) {
    for (const p of e.picks) {
      if (p.theme) out.add(p.theme);
      out.add(p.title);
    }
  }
  return [...out];
}

export async function appendHistory(
  week: string,
  picks: RankedTrend[],
  weeks = DEFAULT_WEEKS
): Promise<void> {
  const hist = await readHistory();
  hist.push({
    week,
    picks: picks.map((p) => ({ title: p.title, bucket: p.bucket, theme: p.theme })),
  });
  const pruned = hist.slice(-weeks);
  await mkdir(path.dirname(HISTORY_FILE), { recursive: true });
  await writeFile(HISTORY_FILE, JSON.stringify(pruned, null, 2), "utf8");
  console.log(`[history] saved ${picks.length} picks for week ${week} (keeping last ${weeks} weeks)`);
}
