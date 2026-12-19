// Responsibility: root HTML shell, global styles, default metadata and the site navbar.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CookieBanner } from "@/components/cookies/cookie-banner";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { APP_NAME } from "@/lib/constants";
import { getOwner } from "@/lib/ownership";
import { getAppUrl } from "@/lib/utils";
import "./globals.css";

// Every page shows who is logged in, so none can be built ahead of time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(getAppUrl()),
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: "Turn a year of your own data into an evidence-backed review and a plan for the next one.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const owner = await getOwner();
  return (
    <html lang="en">
      <body>
        {/* First, so keyboard and screen reader users reach it before the page. */}
        <CookieBanner />
        <Navbar email={owner?.email} />
        {children}
        <Footer />
      </body>
    </html>
  );
}
