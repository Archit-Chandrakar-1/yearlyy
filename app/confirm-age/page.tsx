// Responsibility: shown after logging in to users who have not confirmed they are 18 or older.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AgeGate } from "@/components/auth/age-gate";
import { PageContainer } from "@/components/layout/page-container";
import { getOwner, hasConfirmedAge } from "@/lib/ownership";

export const metadata: Metadata = { title: "Confirm your age" };

export default async function ConfirmAgePage() {
  const owner = await getOwner();
  if (!owner) redirect("/login");
  if (await hasConfirmedAge(owner)) redirect("/dashboard");

  return (
    <PageContainer className="max-w-xl">
      <h1 className="text-title font-semibold">Confirm your age</h1>
      <p className="mt-6 text-lg">
        yearlyy is only for people aged 18 or older. Confirm once to continue. We never ask for your date of birth.
      </p>
      <div className="mt-10">
        <AgeGate />
      </div>
    </PageContainer>
  );
}
