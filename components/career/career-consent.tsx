// Responsibility: explains what the career review and plan send to the AI provider and asks for agreement.
// Update CAREER_CONSENT_VERSION in lib/constants.ts whenever this wording changes.
export function CareerConsent({ isAccepted, onChange }: { isAccepted: boolean; onChange: (isAccepted: boolean) => void }) {
  return (
    <div className="space-y-5">
      <p className="max-w-2xl">
        To make your review, yearlyy sends Google Gemini the observations, evidence, impact, causes, actions and
        evidence labels in your dataset. To make an action plan from it, yearlyy sends your confirmed insights
        and the evidence behind them. Your file name, dates, record IDs and private notes are not sent.
        Company and product names written in your evidence <strong>are</strong> sent. On Google’s free plan, this
        content may be used to improve its products.
      </p>
      <label className="flex max-w-2xl cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={isAccepted}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-dark"
        />
        <span className="font-medium">I agree to send this career data to Google Gemini to make my review and action plan.</span>
      </label>
    </div>
  );
}
