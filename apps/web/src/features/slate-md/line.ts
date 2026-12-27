/** slate.md with one more line at its end. */
export const withLine = (text: string, line: string) => [text.trimEnd(), line].filter(Boolean).join("\n");
