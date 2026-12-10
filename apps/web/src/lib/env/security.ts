const PLACEHOLDER_SECRETS = new Set([
  "kotoba-local-dev-otp-secret-change-me",
  "local_dev_auth_secret_min_32_chars_change_me",
  "local_dev_jwt_secret_min_32_chars_change_me",
  "kotoba_local_dev_otp_pepper_change_me",
  "change_me",
  "changeme",
]);

export function assertWebProductionSecurity(): void {
  const isProd =
    process.env.NODE_ENV?.trim().toLowerCase() === "production" ||
    process.env.ENV?.trim().toLowerCase() === "production";
  if (!isProd || process.env.NEXT_PHASE === "phase-production-build") {
    return;
  }
  if (process.env.DEMO_OTP_CODE?.trim()) {
    throw new Error("Refusing to start in production when DEMO_OTP_CODE is set.");
  }
  if (process.env.COOKIE_SECURE?.trim().toLowerCase() !== "true") {
    throw new Error("Refusing to start in production when COOKIE_SECURE is false.");
  }
  const secret = (process.env.AUTH_SECRET || process.env.JWT_SECRET || "").trim();
  if (!secret || PLACEHOLDER_SECRETS.has(secret) || secret.length < 32) {
    throw new Error(
      "Refusing to start in production with missing or placeholder AUTH_SECRET/JWT_SECRET.",
    );
  }
}
