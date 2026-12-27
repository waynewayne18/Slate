/** What the browser shows when it comes back from a sign-in page. It only ever holds Snow Study's own words. */
export const closingPage = (title: string, text: string) => `<!doctype html>
<html lang="en-GB">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${title}</title>
<style>
  :root { color-scheme: dark light; --ground: #000; --ink: #f7f7fa; }
  @media (prefers-color-scheme: light) { :root { --ground: #fff; --ink: #0a0a0e; } }
  body { margin: 0; min-height: 100vh; display: grid; place-content: center; padding: 24px; box-sizing: border-box; background: var(--ground); color: var(--ink); font: 1.1875rem/1.5 "Geist", system-ui, sans-serif; }
  i { display: inline-block; width: 72px; height: 12px; margin-right: 12px; background: #ff4fa0; }
  i + i { background: #3d8bff; }
  h1 { margin: 24px 0 8px; font-size: 1.625rem; line-height: 1.25; }
  p { margin: 0; max-width: 34ch; }
</style>
<div><i></i><i></i></div>
<h1>${title}</h1>
<p>${text}</p>
</html>`;
