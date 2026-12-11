import { MAILPIT_URL } from "../env";

export async function mailpitAvailable(): Promise<boolean> {
  try {
    return (await fetch(`${MAILPIT_URL}/api/v1/info`)).ok;
  } catch {
    return false;
  }
}

/** Waits for a message to `email` (unique per test, so the shared inbox is never ambiguous) and returns its text. */
export async function waitForEmailText(email: string, timeoutMs = 20_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const search = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    const first = messages[0];
    if (first) {
      const msg = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${first.ID}`)).json()) as { Text: string; HTML: string };
      return `${msg.Text}\n${msg.HTML}`;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email for ${email} within ${timeoutMs}ms`);
}
