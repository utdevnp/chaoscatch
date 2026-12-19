import type { Metadata } from "next";
import Link from "next/link";
import { MeetingForm } from "@/components/meeting-form";

export const metadata: Metadata = {
  title: "New meeting",
};

const outputs = [
  "Topics with a shared category and short summary",
  "Decisions and the reasoning behind them",
  "Plans, open questions, and owned actions",
  "Said by, responsible, due, and involved details",
  "Urgency flags for urgent work",
  "Citations back to the transcript or TL;DR",
];

export default function NewMeetingPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <Link
        href="/meetings"
        className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-muted transition-colors hover:text-ink"
      >
        <span aria-hidden="true">&larr;</span>
        All meetings
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start lg:gap-12">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Ingest a meeting
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
            Add a meeting
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted">
            Paste what was said and what needs to happen next. We&apos;ll turn
            it into a structured record you can revisit and connect to later
            conversations.
          </p>

          <div className="mt-8 rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(23,35,29,0.03)] sm:p-7">
            <MeetingForm />
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-line bg-surface/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              What you&apos;ll get
            </p>
            <ul className="mt-4 space-y-3">
              {outputs.map((output) => (
                <li
                  key={output}
                  className="flex gap-2.5 text-sm leading-5 text-ink/85"
                >
                  <span
                    aria-hidden="true"
                    className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent"
                  />
                  {output}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-line bg-white/35 p-5">
            <p className="text-sm font-semibold text-ink">A useful transcript</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Include speaker names when you have them. Timestamps help
              citations point to the right moment, and clear action lines make
              owners and dates easier to resolve.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
