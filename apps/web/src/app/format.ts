const unit = (name: string, digits: number) => new Intl.NumberFormat("en-GB", { style: "unit", unit: name, maximumFractionDigits: digits });
const kilobytes = unit("kilobyte", 0), megabytes = unit("megabyte", 1), numbers = new Intl.NumberFormat("en-GB");
const days = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const formatBytes = (bytes: number) => (bytes < 1e6 ? kilobytes.format(Math.max(1, bytes / 1e3)) : megabytes.format(bytes / 1e6));
/** "1 page", "1,200 pages" */
export const formatCount = (count: number, one: string) => `${numbers.format(count)} ${one}${count === 1 ? "" : "s"}`;
/** "45 sec", "25 min", "1 h 5 min" */
export function formatDuration(seconds: number): string {
  if (seconds > 0 && seconds < 60) return `${seconds} sec`;
  const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60) % 60;
  return [hours && `${hours} h`, (minutes || !hours) && `${minutes} min`].filter(Boolean).join(" ");
}
export const formatDay = (iso: string) => days.format(new Date(iso));
