export interface Chunk {
  text: string;
  offset: number;
}

/**
 * Split text into ≤ maxChars windows, cutting at a paragraph, then sentence,
 * then word boundary, with `overlap` chars of context carried into the next
 * window so an identifier split across a cut is still seen whole once.
 */
export function chunkText(text: string, maxChars = 4800, overlap = 200): Chunk[] {
  if (text.length <= maxChars) return text ? [{ text, offset: 0 }] : [];
  const chunks: Chunk[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + maxChars, text.length);
    if (end < text.length) {
      const window = text.slice(start, end);
      const minCut = Math.floor(maxChars * 0.5);
      const cut = [window.lastIndexOf('\n\n'), window.search(/[.!?]\s[^.!?]*$/), window.lastIndexOf(' ')].find((i) => i >= minCut);
      if (cut !== undefined) end = start + cut + 1;
    }
    chunks.push({ text: text.slice(start, end), offset: start });
    if (end >= text.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}
