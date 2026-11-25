/** chars/4 heuristic: countTokens is not available on-device. */
export const estTokens = (s: string) => Math.ceil(s.length / 4);
