const A_UPPER = 0x41;
const Z_UPPER = 0x5a;
const A_LOWER = 0x61;
const Z_LOWER = 0x7a;
const DIGIT_0 = 0x30;
const DIGIT_9 = 0x39;

const SANS_BOLD_UPPER = 0x1d5d4;
const SANS_BOLD_LOWER = 0x1d5ee;
const SANS_BOLD_DIGIT = 0x1d7ec;

const SANS_ITALIC_UPPER = 0x1d608;
const SANS_ITALIC_LOWER = 0x1d622;

function transform(input: string, upperBase: number, lowerBase: number, digitBase?: number): string {
  let out = "";
  for (const ch of input) {
    const cp = ch.codePointAt(0)!;
    if (cp >= A_UPPER && cp <= Z_UPPER) {
      out += String.fromCodePoint(upperBase + (cp - A_UPPER));
    } else if (cp >= A_LOWER && cp <= Z_LOWER) {
      out += String.fromCodePoint(lowerBase + (cp - A_LOWER));
    } else if (digitBase && cp >= DIGIT_0 && cp <= DIGIT_9) {
      out += String.fromCodePoint(digitBase + (cp - DIGIT_0));
    } else {
      out += ch;
    }
  }
  return out;
}

export function toSansBold(s: string): string {
  return transform(s, SANS_BOLD_UPPER, SANS_BOLD_LOWER, SANS_BOLD_DIGIT);
}

export function toSansItalic(s: string): string {
  return transform(s, SANS_ITALIC_UPPER, SANS_ITALIC_LOWER);
}

// Strips dashes that make output read as AI-written: em-dashes (—), en-dashes (–),
// and the spaced-hyphen ( - ) construct used as a dash. Leaves compound-word
// hyphens (end-to-end, BFSI-focused) untouched. Belt-and-suspenders pass on
// top of the explicit style-guide instruction.
export function stripDashes(input: string): string {
  return input
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/ +- +/g, ", ")
    .replace(/,\s*,/g, ",")
    .replace(/,\s*\./g, ".")
    .replace(/,\s*\?/g, "?")
    .replace(/,\s*!/g, "!");
}

// Converts a LinkedIn-bound post written with markdown emphasis into
// LinkedIn-rendering unicode. **bold** -> 𝗯𝗼𝗹𝗱, *italic* -> 𝘪𝘵𝘢𝘭𝘪𝘤.
// Handles inner whitespace and punctuation; non-ASCII chars pass through.
// NOTE: the founder-voice rework outputs plain text, so the pipeline uses
// toPlainPost() instead. Kept for any caller that still wants unicode emphasis.
export function applyEmphasisToUnicode(input: string): string {
  const cleaned = stripDashes(input);
  let out = cleaned.replace(/\*\*([^*\n][^*\n]*?)\*\*/g, (_, inner) => toSansBold(inner));
  out = out.replace(/(^|[^*])\*([^*\n][^*\n]*?)\*(?!\*)/g, (_m, pre, inner) => pre + toSansItalic(inner));
  return out;
}

// The current house style is plain text: no unicode bold, no markdown emphasis.
// Strip any stray ** or * the model emits (keeping the inner text) and then run
// the dash cleanup. Belt-and-suspenders on top of the style-guide instruction.
export function toPlainPost(input: string): string {
  const unbolded = input
    .replace(/\*\*([^*\n][^*\n]*?)\*\*/g, "$1")
    .replace(/(^|[^*])\*([^*\n][^*\n]*?)\*(?!\*)/g, "$1$2");
  return stripDashes(unbolded);
}
