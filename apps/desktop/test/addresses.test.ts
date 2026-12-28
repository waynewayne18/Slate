import { expect, test } from "vitest";
import { isHome, webPage } from "../src/addresses.ts";

const home = "http://127.0.0.1:4313";

test("the window stays on Snow Study's own page", () => {
  expect(isHome(home, "http://127.0.0.1:4313/")).toBe(true);
  expect(isHome(home, "http://127.0.0.1:4313/#/t/maths/smart")).toBe(true);
  for (const other of ["http://127.0.0.1:4313/api/topics", "http://127.0.0.1:4314/", "http://localhost:4313/", "https://127.0.0.1:4313/", "http://127.0.0.1:4313@example.com/", "about:blank", "javascript:alert(1)", "nonsense"])
    expect(isHome(home, other), other).toBe(false);
});

test("only other sites open in the browser, and always over https", () => {
  expect(webPage("https://example.com/a?b=c#d")).toBe("https://example.com/a?b=c#d");
  expect(webPage("http://example.com/")).toBe("https://example.com/");
  expect(webPage("mailto:contact@snowstudy.app?subject=Hello")).toBe("mailto:contact@snowstudy.app?subject=Hello");
  for (const refused of ["http://127.0.0.1:4313/api/topics", "http://localhost/", "http://[::1]/", "file:///etc/passwd", "javascript:alert(1)", "smb://server/share", "ms-settings:", "mailto:a@example.com", ""])
    expect(webPage(refused), refused).toBeUndefined();
});
