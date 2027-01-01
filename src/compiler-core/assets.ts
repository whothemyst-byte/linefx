export type AssetMap = Record<string, string>;
export type FontMap = Record<string, string>;

export const MAX_ASSET_BYTES = 10 * 1024 * 1024;
export const MAX_TOTAL_ASSET_BYTES = 25 * 1024 * 1024;

export interface ValidatedAsset {
  dataUrl: string;
  bytes: number;
  mime: "image/png" | "image/jpeg" | "image/webp";
}

export interface ValidatedFont {
  dataUrl: string;
  bytes: number;
  mime: "font/woff2" | "font/ttf" | "font/otf";
}

const decodeBase64 = (value: string): Uint8Array | undefined => {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 !== 0) return undefined;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const output = new Uint8Array((value.length / 4) * 3 - (value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0));
  let outputIndex = 0;
  for (let index = 0; index < value.length; index += 4) {
    const a = alphabet.indexOf(value[index]!);
    const b = alphabet.indexOf(value[index + 1]!);
    const cChar = value[index + 2]!;
    const dChar = value[index + 3]!;
    const c = cChar === "=" ? -1 : alphabet.indexOf(cChar);
    const d = dChar === "=" ? -1 : alphabet.indexOf(dChar);
    if (a < 0 || b < 0 || (cChar !== "=" && c < 0) || (dChar !== "=" && d < 0)) return undefined;
    output[outputIndex++] = (a << 2) | (b >> 4);
    if (c >= 0) output[outputIndex++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0) output[outputIndex++] = ((c & 3) << 6) | d;
  }
  return output;
};

const hasPngSignature = (bytes: Uint8Array): boolean =>
  bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
const hasJpegSignature = (bytes: Uint8Array): boolean =>
  bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
const hasWebpSignature = (bytes: Uint8Array): boolean =>
  bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
  String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";

export function validateAssetDataUrl(dataUrl: string): ValidatedAsset | undefined {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/i.exec(dataUrl);
  if (!match) return undefined;
  const bytes = decodeBase64(match[2]!);
  if (!bytes) return undefined;
  const mime = match[1]!.toLowerCase() as ValidatedAsset["mime"];
  const valid = mime === "image/png" ? hasPngSignature(bytes)
    : mime === "image/jpeg" ? hasJpegSignature(bytes) : hasWebpSignature(bytes);
  return valid ? { dataUrl, bytes: bytes.length, mime } : undefined;
}

export function validateFontDataUrl(dataUrl: string): ValidatedFont | undefined {
  const match = /^data:(font\/(?:woff2|ttf|otf));base64,(.+)$/i.exec(dataUrl);
  if (!match) return undefined;
  const bytes = decodeBase64(match[2]!);
  if (!bytes) return undefined;
  const mime = match[1]!.toLowerCase() as ValidatedFont["mime"];
  const signature = String.fromCharCode(...bytes.slice(0, 4));
  const trueTypeSignature = signature === "\u0000\u0001\u0000\u0000" || signature === "true";
  const valid = mime === "font/woff2" ? signature === "wOF2"
    : mime === "font/ttf" ? trueTypeSignature
      : signature === "OTTO" || trueTypeSignature;
  return valid ? { dataUrl, bytes: bytes.length, mime } : undefined;
}

export function normalizeAssetPath(value: string): string {
  return value.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+/g, "/");
}

export function assetPathError(value: string): "remote" | "escape" | undefined {
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(value) || value.startsWith("//")) return "remote";
  if (value.startsWith("/") || value.startsWith("\\") || value.includes("..")) return "escape";
  return undefined;
}
