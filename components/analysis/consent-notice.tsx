// Responsibility: explains what is sent to the AI provider and asks for agreement. Update
// CONSENT_VERSION in lib/constants.ts whenever this wording changes.

interface ConsentNoticeProps {
  isAccepted: boolean;
  onChange: (isAccepted: boolean) => void;
}

export function ConsentNotice({ isAccepted, onChange }: ConsentNoticeProps) {
  return (
    <section aria-labelledby="consent-title">
      <h2 id="consent-title" className="text-2xl font-semibold tracking-tight">
        Before we send anything to Google Gemini
      </h2>
      <ul className="mt-4 max-w-2xl list-disc space-y-2 pl-5">
        <li>
          <strong>What is sent:</strong> your review’s year, focus and goals, plus dates, titles,
          descriptions, categories and amounts from up to 300 of your saved entries. Columns you left out
          are not included.
        </li>
        <li>
          <strong>What is hidden first:</strong> emails, phone numbers, links, and PAN, Aadhaar, card and UPI
          numbers we recognise. We also try to hide people’s names, but some will be missed. Addresses and
          anything else written in your entries are <strong>not</strong> hidden.
        </li>
        <li>
          <strong>Why:</strong> only to find insights and recommendations about your year.
        </li>
        <li>
          <strong>Who handles it:</strong> Google, under its{" "}
          <a
            href="https://ai.google.dev/gemini-api/terms"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Gemini API terms
          </a>
          . On its free plan, Google may use this content to improve its products.
        </li>
      </ul>
      <label className="mt-6 flex max-w-2xl cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={isAccepted}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-dark"
        />
        <span className="font-medium">I agree to send this data to Google Gemini to analyse my year.</span>
      </label>
    </section>
  );
}
