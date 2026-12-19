"use client";

import Link from "next/link";

export default function ErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-20 sm:px-6">
      <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-accent">
        Something went wrong
      </p>
      <h1 className="mt-4 text-balance text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-4xl">
        This page couldn&apos;t be loaded.
      </h1>
      <p className="mt-4 max-w-lg text-pretty text-base leading-7 text-muted">
        The local database may be busy or temporarily unavailable. Your saved
        meetings are untouched. Try loading this view again.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-accent"
        >
          Try again
        </button>
        <Link
          href="/meetings"
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface/70 px-5 text-sm font-semibold text-ink transition-colors hover:border-accent/30"
        >
          Back to meetings
        </Link>
      </div>
    </main>
  );
}
