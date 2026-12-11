import type { Metadata } from "next";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";

export const metadata: Metadata = {
  title: "BriefReady X — Understand Before You Build",
  description:
    "BriefReady X transforms vague client requests into structured, evidence-backed project briefs using intelligent requirement analysis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="scroll-smooth"
      suppressHydrationWarning
    >
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
        />
      </head>
      <body className="bg-background text-ink font-body antialiased selection:bg-[#EAF0FF] selection:text-[#172443]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
