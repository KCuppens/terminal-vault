import QRCode from "qrcode";

/** Byte capacity of the largest QR (version 40) at error-correction level L. */
const QR_MAX_BYTES = 2953;

/** Payload read by the mobile app's key scanner. Keep in sync with terminal-vault-mobile/src/lib/keyQr.ts. */
export function keyQrPayload(name: string, pem: string): string {
  return JSON.stringify({ tv: 1, name, key: pem });
}

/** Renders the key as a QR data URL. Throws a readable error when the key is too large for one code. */
export async function keyQrDataUrl(name: string, pem: string): Promise<string> {
  const payload = keyQrPayload(name, pem);
  if (new TextEncoder().encode(payload).length > QR_MAX_BYTES) {
    throw new Error("This key is too large for one QR code. Use an ed25519 key.");
  }
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: payload.length > 1800 ? "L" : "M",
    margin: 2,
    width: 520,
    color: { dark: "#000000", light: "#ffffff" },
  });
}
