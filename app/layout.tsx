import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Cahos Catch — Meeting intelligence",
    template: "%s · Cahos Catch",
  },
  description:
    "Turn meeting transcripts into topics, decisions, plans, questions, and owned action items.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-line/80">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-6 text-xs leading-5 text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>Cahos Catch · Meeting intelligence</p>
            <p>Local-first notes for your next meeting.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
