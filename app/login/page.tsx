// Responsibility: login page. The middleware sends users who are already logged in to /dashboard.
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { PageContainer } from "@/components/layout/page-container";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Log in" };

interface LoginPageProps {
  searchParams: Promise<{ confirmation?: string; age?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { confirmation, age } = await searchParams;
  return (
    <PageContainer className="max-w-xl">
      <h1 className="text-title font-semibold">Welcome back</h1>
      {/* Set by components/auth/age-gate.tsx. */}
      {age && (
        <Card role="status" className="mt-10">
          yearlyy is only for people aged 18 or older, so you have been logged out. We did not save your answer.
        </Card>
      )}
      {/* Set by app/auth/callback/route.ts. */}
      {confirmation && (
        <Card role="status" className="mt-10">
          {confirmation === "opened"
            ? "Log in to finish confirming your email."
            : "That link has expired or was already used. If you have confirmed your email, log in. Otherwise sign up again for a new link."}
        </Card>
      )}
      <div className="mt-10">
        <AuthForm mode="login" />
      </div>
    </PageContainer>
  );
}
