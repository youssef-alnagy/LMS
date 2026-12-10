// @vitest-environment node
import { describe, expect, it } from "vitest";
import { passwordResetEmail } from "./templates";
import { escapeHtml } from "./render";

describe("passwordResetEmail", () => {
  const url = "http://localhost:3000/en/reset-password?token=abc_DEF-123";

  it("renders English LTR with a link in both html and text", () => {
    const email = passwordResetEmail("en", "Sara <b>", url);
    expect(email.subject).toBe("Reset your password");
    expect(email.html).toContain('lang="en"');
    expect(email.html).toContain('dir="ltr"');
    expect(email.html).toContain(url);
    expect(email.html).toContain("Sara &lt;b&gt;");
    expect(email.text).toContain(url);
    expect(email.text).toContain("Hello Sara <b>,");
  });

  it("renders Arabic RTL", () => {
    const email = passwordResetEmail("ar", "سارة", url);
    expect(email.html).toContain('lang="ar"');
    expect(email.html).toContain('dir="rtl"');
    expect(email.subject).not.toBe("Reset your password");
    expect(email.text).toContain("سارة");
  });
});

describe("escapeHtml", () => {
  it("escapes markup characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});
