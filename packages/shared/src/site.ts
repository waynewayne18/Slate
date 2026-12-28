/** GitHub sends people on from here if the repository gets another name. */
export const SOURCE_PAGE = "https://github.com/waynewayne18/SnowStudy";
/** Where anyone can read about Snow Study and download it. */
export const WEBSITE = "https://snowstudy.app";
/** Where feedback goes. */
export const CONTACT = "contact@snowstudy.app";
export const PRIVACY_PAGE = `${SOURCE_PAGE}/blob/main/PRIVACY.md`;

/** GitHub refuses an address of more than about 8,000 characters, and one letter can take up nine of them. */
const LONGEST_REPORT = 6000;
/** Where anyone can tell the maintainers about something an AI wrote. The form is filled in, and nothing is sent until the student sends it there. */
export function reportPage(what: string, text: string): string {
  let report = "";
  for (const letter of text.toWellFormed()) {
    const next = encodeURIComponent(letter);
    if (report.length + next.length > LONGEST_REPORT) break;
    report += next;
  }
  return `${SOURCE_PAGE}/issues/new?template=ai-report.yml&title=${encodeURIComponent(`AI report: ${what}`)}&text=${report}`;
}
