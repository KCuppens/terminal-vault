import { describe, expect, it } from "vitest";

import { keyQrDataUrl, keyQrPayload } from "./keyQr";

const PEM = "-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----\n";

describe("keyQr", () => {
  it("carries the name and key in a versioned payload", () => {
    expect(JSON.parse(keyQrPayload("laptop", PEM))).toEqual({ tv: 1, name: "laptop", key: PEM });
  });

  it("renders a small key as an image", async () => {
    expect(await keyQrDataUrl("laptop", PEM)).toMatch(/^data:image\/png;base64,/);
  });

  it("refuses a key too large for one QR code", async () => {
    await expect(keyQrDataUrl("big", "x".repeat(3500))).rejects.toThrow("too large");
  });
});
