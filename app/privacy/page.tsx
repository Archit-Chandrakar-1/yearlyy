// Responsibility: privacy notice. Update PRIVACY_NOTICE_VERSION in lib/constants.ts when it changes.
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { PrivacyContact } from "@/components/legal/privacy-contact";
import { PRIVACY_NOTICE_VERSION } from "@/lib/constants";

export const metadata: Metadata = { title: "Privacy Notice" };

const LIST = "list-disc space-y-2 pl-5";

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Notice" version={PRIVACY_NOTICE_VERSION}>
      <LegalSection title="Who can use yearlyy">
        <p>
          yearlyy is only for people aged 18 or older. We do not ask for your date of birth. We store only that you
          confirmed your age, when you did, and which versions of this notice and the Terms were shown.
        </p>
      </LegalSection>
      <LegalSection title="What we collect">
        <ul className={LIST}>
          <li>Your email address and password. Supabase stores the password in scrambled (hashed) form.</li>
          <li>The reviews you create: their name, year, focus and any goals you write.</li>
          <li>The entries you choose to keep from your files. The files themselves are not kept.</li>
          <li>The questions you ask, and the insights, answers and plans made for you.</li>
          <li>What you agreed to, and when: your age confirmation and your consent to AI analysis.</li>
          <li>Technical details, such as your IP address, that our hosting providers record to run and protect the service.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Why we collect it">
        <ul className={LIST}>
          <li>To create your account and keep it secure.</li>
          <li>To make your reviews, answers and plans.</li>
          <li>To keep a record of your choices, and to find and fix faults.</li>
        </ul>
        <p>We do not sell your data or use it for advertising.</p>
      </LegalSection>
      <LegalSection title="How uploaded records are processed">
        <p>
          When you choose a file, our server reads it and shows you a preview. You decide which columns to keep. Columns
          that look like personal details start unticked. Only the entries you save, dated in the review year or with no
          date, are stored. Other yearlyy users cannot see them.
        </p>
      </LegalSection>
      <LegalSection title="AI analysis by Google Gemini">
        <p>
          Our AI provider is Google, through the Gemini API. Nothing is sent until you agree on the page that uses it,
          and that page lists what is sent. On the free plan of the Gemini API, Google may use this content to improve
          its products.
        </p>
        <p>
          Before sending, we hide emails, phone numbers, links and ID numbers that our software recognises.{" "}
          <strong>Automated redaction may not identify everything.</strong> Names, addresses and other details written in
          your entries can be missed, so leave out anything you do not want to share.
        </p>
      </LegalSection>
      <LegalSection title="Who handles your data">
        <ul className={LIST}>
          <li>
            <strong>Supabase</strong> provides the database and login.
          </li>
          <li>
            <strong>Vercel</strong> hosts the website and runs its server.
          </li>
          <li>
            <strong>Google</strong> processes what is sent to Gemini.
          </li>
        </ul>
        <p>These companies may process data in countries other than yours.</p>
      </LegalSection>
      <LegalSection title="Cookies">
        <p>
          yearlyy uses only necessary cookies. See the{" "}
          <Link href="/cookies" className="font-medium underline underline-offset-4">
            Cookie Policy
          </Link>
          .
        </p>
      </LegalSection>
      <LegalSection title="How long we keep it">
        <p>
          We keep your account and reviews until you ask us to delete them. There is no automatic deletion yet. Copies
          can remain for a limited time in our providers’ backups and logs. Content already sent to Google is kept under
          Google’s own terms.
        </p>
      </LegalSection>
      <LegalSection id="delete-my-data" title="Delete my data">
        <p>
          The app has no delete button yet. To have one review or your whole account deleted, write from the email address
          of your account to <PrivacyContact subject="Delete my yearlyy data" />. Deleting an account removes its
          reviews, entries, insights, conversations, plans and consent records.
        </p>
      </LegalSection>
      <LegalSection title="Your rights">
        <p>You can ask us to:</p>
        <ul className={LIST}>
          <li>tell you what data we hold about you, and give you a copy</li>
          <li>correct or complete it</li>
          <li>delete it</li>
          <li>record that you withdraw your consent to AI analysis, which stops future analysis but not what was already sent</li>
        </ul>
        <p>You may have other rights under the law where you live.</p>
      </LegalSection>
      <LegalSection id="contact" title="Contact and grievance support">
        <p>
          For questions, requests or complaints about your data, write to <PrivacyContact subject="yearlyy privacy request" />.
          If you are not satisfied with the answer, you may be able to complain to the data protection authority where you
          live.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
