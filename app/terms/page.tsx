// Responsibility: terms of use. Update TERMS_VERSION in lib/constants.ts when they change.
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { PrivacyContact } from "@/components/legal/privacy-contact";
import { TERMS_VERSION } from "@/lib/constants";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use" version={TERMS_VERSION}>
      <LegalSection title="You must be 18 or older">
        <p>
          <strong>yearlyy is currently available only to users aged 18 or older.</strong> If you are under 18, do not
          create an account or upload any data. Accounts found to belong to someone under 18 may be closed.
        </p>
      </LegalSection>
      <LegalSection title="Upload only data you may use">
        <p>
          Upload only data that is yours or that you are authorised to use. Leave out other people’s personal details and
          your employer’s or clients’ confidential information unless you have permission. Your data stays yours. You allow
          us to process it only to provide yearlyy to you.
        </p>
      </LegalSection>
      <LegalSection title="AI results can be wrong">
        <p>
          Insights, answers and plans are written by AI and may contain errors, even when they show evidence and a
          confidence level. Review them yourself before you rely on them or share them.
        </p>
      </LegalSection>
      <LegalSection title="Not professional advice">
        <p>
          yearlyy does not provide legal, medical or financial advice. Speak to a qualified professional before making
          decisions in those areas.
        </p>
      </LegalSection>
      <LegalSection title="What you must not do">
        <ul className="list-disc space-y-2 pl-5">
          <li>Try to reach another person’s account or data.</li>
          <li>Upload unlawful or harmful content, or data you took without permission.</li>
          <li>Use yearlyy to monitor, profile or make decisions about other people.</li>
          <li>Disrupt the service, get around its limits or safeguards, or use automated tools to overload it.</li>
        </ul>
        <p>We may suspend or close an account that breaks these terms.</p>
      </LegalSection>
      <LegalSection title="Your account, and deleting it">
        <p>
          Keep your password private, and tell us if you think someone else has used your account. You can stop using
          yearlyy at any time. To have your account and its data deleted, write to{" "}
          <PrivacyContact subject="Delete my yearlyy account" />. The{" "}
          <Link href="/privacy#delete-my-data" className="font-medium underline underline-offset-4">
            Privacy Notice
          </Link>{" "}
          explains what is removed. Deletion cannot be undone.
        </p>
      </LegalSection>
      <LegalSection title="An early version">
        <p>
          yearlyy is an early version. It may change, stop working or lose data, so keep your own copies of your files. If
          we change these terms, the date at the top changes too.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
