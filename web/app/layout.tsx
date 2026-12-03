import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { StepBar } from "@/components/StepBar";
import { ILLUSTRATIVE_LABEL } from "@/lib/steps";
import "./globals.css";

export const metadata: Metadata = {
  title: "Measuring What Matters",
  description:
    "Strategic Sustainability Assessment of MOH Health Programmes (Version 1)",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Build every page fresh on each request, so each page gets its own
  // security token (nonce). See proxy.ts and lib/csp.ts.
  await connection();

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-800">
        <header className="bg-teal-800 text-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
            <Link href="/" className="font-semibold hover:underline">
              Measuring What Matters
            </Link>
            <Link href="/report" className="text-sm hover:underline">
              Report
            </Link>
          </div>
        </header>
        <p
          role="note"
          className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-900"
        >
          {ILLUSTRATIVE_LABEL}
        </p>
        <StepBar />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
