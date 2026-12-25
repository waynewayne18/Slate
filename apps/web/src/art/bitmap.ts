/** Turns rows of characters into one SVG path per character, joining neighbours so there are no hairline gaps. */
export function toPaths(rows: readonly string[]): Record<string, string> {
  const paths: Record<string, string> = {};
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const char = row[x]!;
      let end = x + 1;
      while (row[end] === char) end++;
      if (char !== ".") paths[char] = `${paths[char] ?? ""}M${x} ${y}h${end - x}v1h${x - end}z`;
      x = end;
    }
  });
  return paths;
}
