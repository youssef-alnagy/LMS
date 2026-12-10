// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ host: "", sendMail: vi.fn() }));
vi.mock("@/lib/config/env", () => ({
  env: { get smtp() { return { host: state.host, port: 1025, secure: false, user: "", password: "", from: "Library <l@example.com>" }; } },
}));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: state.sendMail }) } }));

import { sendEmail } from "./mailer";

const message = { to: "a@test.local", subject: "s", html: "<p>h</p>", text: "h" };

beforeEach(() => {
  state.sendMail.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  (globalThis as { __lmsMailer?: unknown }).__lmsMailer = undefined;
});

describe("sendEmail", () => {
  it("skips and returns false when SMTP_HOST is unset", async () => {
    state.host = "";
    await expect(sendEmail(message)).resolves.toBe(false);
    expect(state.sendMail).not.toHaveBeenCalled();
  });

  it("returns true when the server accepts the message", async () => {
    state.host = "smtp.local";
    state.sendMail.mockResolvedValue({});
    await expect(sendEmail(message)).resolves.toBe(true);
    expect(state.sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: "a@test.local", from: "Library <l@example.com>" }));
  });

  it("never throws: returns false when sending fails", async () => {
    state.host = "smtp.local";
    state.sendMail.mockRejectedValue(new Error("connection refused"));
    await expect(sendEmail(message)).resolves.toBe(false);
  });
});
