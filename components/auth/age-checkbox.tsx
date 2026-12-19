// Responsibility: the required 18+ confirmation, with links to the documents it refers to.
import Link from "next/link";

const LINK = "font-medium text-dark underline underline-offset-4";

interface AgeCheckboxProps {
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
}

export function AgeCheckbox({ isChecked, onChange }: AgeCheckboxProps) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="ageConfirmed"
          required
          checked={isChecked}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-dark"
        />
        <span className="font-medium">I confirm that I am 18 years of age or older.</span>
      </label>
      {/* New tabs, so nothing typed into the form is lost. */}
      <p className="ml-8 mt-2 text-sm text-dark/75">
        Read the{" "}
        <Link href="/privacy" target="_blank" className={LINK}>
          Privacy Notice
        </Link>{" "}
        and{" "}
        <Link href="/terms" target="_blank" className={LINK}>
          Terms of Use
        </Link>
        .
      </p>
    </div>
  );
}
