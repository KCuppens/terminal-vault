/** Largest base64 payload accepted from a remote OSC 52 write (~750 KiB of text). */
const MAX_PAYLOAD = 1_000_000;

/**
 * Text to place on the clipboard for an OSC 52 `Pc;Pd` body, or null when there is nothing to
 * write. Read requests (`?`), clears (empty payload), oversized or malformed payloads are
 * ignored: the remote side may write the clipboard but can never read it.
 */
export function decodeOsc52(data: string): string | null {
  const sep = data.indexOf(";");
  if (sep < 0) return null;
  const payload = data.slice(sep + 1);
  if (payload === "" || payload === "?" || payload.length > MAX_PAYLOAD) return null;
  try {
    const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return text === "" ? null : text;
  } catch {
    return null;
  }
}
