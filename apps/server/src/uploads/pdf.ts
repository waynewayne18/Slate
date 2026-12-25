import { getDocumentProxy } from "unpdf";

/** The text of each page. A page that is only a picture has none. */
export async function readPdf(data: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(data, { verbosity: 0 }).catch((error: Error) => { throw error.name === "PasswordException" ? new Error("locked") : error; });
  const pages: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number), { items } = await page.getTextContent();
    const text = items.map((item) => ("str" in item ? `${item.str}${item.hasEOL ? "\n" : ""}` : "")).join("").trim();
    if (text) pages.push(`Page ${number}\n${text}`);
    page.cleanup();
  }
  return pages.join("\n\n");
}
