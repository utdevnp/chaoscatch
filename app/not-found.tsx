import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Not found",
};

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-20 sm:px-6">
      <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-accent">
        404
      </p>
      <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
        That page isn&apos;t in the notes.
      </h1>
      <p className="mt-4 max-w-lg text-pretty text-base leading-7 text-muted">
        The meeting or topic may have moved, or the link may be incomplete.
        Your saved meetings are still available from the library.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/meetings"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-accent"
        >
          Back to meetings
          <span aria-hidden="true">&rarr;</span>
        </Link>
        <Link
          href="/meetings/new"
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface/70 px-5 text-sm font-semibold text-ink transition-colors hover:border-accent/30"
        >
          Add a meeting
        </Link>
      </div>
    </main>
  );
}
