// Responsibility: signup page. The middleware sends users who are already logged in to /dashboard.
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { PageContainer } from "@/components/layout/page-container";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <PageContainer className="max-w-xl">
      <h1 className="text-title font-semibold">Create your account</h1>
      <div className="mt-10">
        <AuthForm mode="signup" />
      </div>
    </PageContainer>
  );
}
