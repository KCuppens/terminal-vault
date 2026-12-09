import { describe, expect, it } from "vitest";

import { decodeOsc52 } from "./osc52";

describe("decodeOsc52", () => {
  it("decodes a write to the clipboard, including UTF-8", () => {
    expect(decodeOsc52("c;aGVsbG8=")).toBe("hello");
    expect(decodeOsc52(`c;${btoa(String.fromCharCode(...new TextEncoder().encode("é")))}`)).toBe("é");
  });

  it("never honours read requests, clears or malformed payloads", () => {
    expect(decodeOsc52("c;?")).toBeNull();
    expect(decodeOsc52("c;")).toBeNull();
    expect(decodeOsc52("nosemicolon")).toBeNull();
    expect(decodeOsc52("c;!!!not base64")).toBeNull();
    expect(decodeOsc52("c;/w==")).toBeNull();
  });
});
