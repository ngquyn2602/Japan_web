import crypto from "node:crypto";
export { assertWebProductionSecurity } from "@/lib/env/security";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  if (email.includes("..")) return false;
  return EMAIL_REGEX.test(email);
}

export function generateOtpCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function generateSalt(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

function getOtpSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.JWT_SECRET ||
    "kotoba-local-dev-otp-secret-change-me"
  );
}

export function hashOtp(email: string, code: string, salt: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${email}:${salt}:${code}`)
    .digest("hex");
}

export function verifyOtpHash(
  email: string,
  code: string,
  salt: string,
  expectedHash: string,
): boolean {
  const actualHash = hashOtp(email, code, salt);
  const actualBuf = Buffer.from(actualHash, "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");
  if (actualBuf.length === 0 || actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
