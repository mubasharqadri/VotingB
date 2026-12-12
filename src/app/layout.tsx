import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "VoteRoll — Constituency Voter Registry", template: "%s · VoteRoll" },
  description:
    "Professional voter registry management organised by constituency: registration, polling stations, turnout, analytics and audit trail.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
