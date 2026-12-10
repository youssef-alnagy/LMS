import { describe, expect, it } from "vitest";
import { isMessageKey, msg, parseMessage, translateMessage } from "./messages";

describe("validation messages", () => {
  it("encodes and parses params", () => {
    const raw = msg("validation.maxLength", { max: 150 });
    expect(raw).toBe("validation.maxLength?max=150");
    expect(parseMessage(raw)).toEqual({ key: "validation.maxLength", params: { max: 150 } });
  });

  it("recognises keys and leaves plain text alone", () => {
    expect(isMessageKey("validation.required")).toBe(true);
    expect(isMessageKey("This email is already registered.")).toBe(false);
    const t = Object.assign((key: string, values?: Record<string, string | number>) => `${key}:${JSON.stringify(values ?? {})}`, {
      has: (key: string) => key === "validation.required",
    });
    expect(translateMessage(t, "validation.required")).toBe('validation.required:{}');
    expect(translateMessage(t, "Already translated")).toBe("Already translated");
    expect(translateMessage(t, "validation.unknown")).toBe("validation.unknown");
  });
});
