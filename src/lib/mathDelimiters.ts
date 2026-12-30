// mathDelimiters — picks which "$$…$$" formulas in scraped past-paper text sit inside their sentence and which keep a line of their own

// The scraped papers write every formula as $$…$$, which MathJax typesets as display math: centred, on
// its own line. That breaks up a sentence such as "Let $$x, y,$$ and $$z$$ be real numbers". A lone
// formula is rewritten to \(…\), MathJax's inline delimiter (layout.tsx); a run of two or more formulas
// with only spaces between them is a set of equations or solution steps, so it stays on its own lines.
const DISPLAY_BLOCK = /\$\$([\s\S]+?)\$\$/g;

export function inlineLoneMath(text: string): string {
  const blocks = [...text.matchAll(DISPLAY_BLOCK)];
  if (blocks.length === 0) return text;

  const end = (m: RegExpMatchArray) => (m.index ?? 0) + m[0].length;
  const onlySpaceBetween = (from: number, to: number) => text.slice(from, to).trim() === "";

  let out = "";
  let cursor = 0;
  blocks.forEach((m, i) => {
    const start = m.index ?? 0;
    const prev = blocks[i - 1];
    const next = blocks[i + 1];
    const inRun =
      (prev !== undefined && onlySpaceBetween(end(prev), start)) ||
      (next !== undefined && onlySpaceBetween(end(m), next.index ?? 0));
    out += text.slice(cursor, start) + (inRun ? m[0] : `\\(${m[1]}\\)`);
    cursor = end(m);
  });
  return out + text.slice(cursor);
}
