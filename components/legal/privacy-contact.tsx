// Responsibility: the privacy contact as an email link, or a clear note that it is not set up yet.
import { getPrivacyContact } from "@/lib/privacy-contact";

export function PrivacyContact({ subject }: { subject: string }) {
  const email = getPrivacyContact();
  if (!email) {
    return (
      <strong className="rounded bg-primary/25 px-1.5 py-0.5">
        [Contact address not set up yet. Site owner: set PRIVACY_CONTACT_EMAIL.]
      </strong>
    );
  }
  return (
    <a
      href={`mailto:${email}?subject=${encodeURIComponent(subject)}`}
      className="break-all font-medium underline underline-offset-4"
    >
      {email}
    </a>
  );
}
