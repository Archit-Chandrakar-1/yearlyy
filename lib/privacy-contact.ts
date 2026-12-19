// Responsibility: the address for privacy requests and complaints, set by whoever runs the app.
import "server-only";

/** Returns null until PRIVACY_CONTACT_EMAIL is set to an email address. Never invent a fallback. */
export function getPrivacyContact(): string | null {
  const email = process.env.PRIVACY_CONTACT_EMAIL?.trim() ?? "";
  return /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(email) ? email : null;
}
