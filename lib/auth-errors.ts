// Responsibility: turns Supabase Auth errors into messages that tell the user what to do.

const MESSAGES: Record<string, string> = {
  invalid_credentials: "The email or password is incorrect.",
  email_not_confirmed: "Confirm your email first. Open the link we sent you, then log in.",
  user_already_exists: "There is already an account with this email. Log in instead.",
  email_exists: "There is already an account with this email. Log in instead.",
  weak_password: "Choose a stronger password. Use at least 8 characters that are hard to guess.",
  email_address_invalid: "Enter a valid email address.",
  validation_failed: "Enter a valid email address and password.",
  signup_disabled: "New accounts can’t be created right now.",
  email_provider_disabled: "Logging in with email is turned off right now.",
  user_banned: "This account has been blocked.",
  over_request_rate_limit: "Too many attempts. Wait a few minutes and try again.",
  over_email_send_rate_limit: "Too many emails were sent. Wait a while before trying again.",
};

export const AGE_REQUIRED_MESSAGE = "yearlyy is only for people aged 18 or older. Confirm your age to create an account.";

export function getAuthErrorMessage(error: unknown): string {
  const { code, name, status } = (error ?? {}) as { code?: string; name?: string; status?: number };
  if (code && Object.hasOwn(MESSAGES, code)) return MESSAGES[code];
  if (status === 429) return MESSAGES.over_request_rate_limit;
  if (name === "AuthRetryableFetchError") {
    return "The login service couldn’t be reached. Check your connection and try again.";
  }
  return "Something went wrong on our side. Try again in a moment.";
}
