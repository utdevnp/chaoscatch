import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { DeepSeekKeyForm } from "@/components/deepseek-key-form";
import { getDb } from "@/lib/db/client";
import { getDeepSeekSettingsStatus } from "@/lib/meetings/settings";

export const metadata: Metadata = {
  title: "Settings",
};

function SettingsSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl border border-line bg-surface p-5 sm:p-7"
    >
      <span className="block h-6 w-48 animate-pulse rounded-full bg-line/80" />
      <span className="mt-3 block h-4 w-72 max-w-full animate-pulse rounded-full bg-line/70" />
      <div className="mt-7 rounded-xl border border-line bg-white/50 p-4">
        <span className="block h-4 w-40 animate-pulse rounded-full bg-line/80" />
        <span className="mt-2 block h-3 w-full max-w-md animate-pulse rounded-full bg-line/70" />
      </div>
      <span className="mt-8 block h-4 w-28 animate-pulse rounded-full bg-line/80" />
      <span className="mt-3 block h-12 w-full animate-pulse rounded-xl bg-line/60" />
    </div>
  );
}

async function DeepSeekSettingsCard() {
  await io();
  const status = getDeepSeekSettingsStatus(getDb());

  return <DeepSeekKeyForm initialStatus={status} />;
}

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
        Local configuration
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
        Settings
      </h1>
      <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted">
        Manage the DeepSeek credential used for meeting extraction and the
        shared categories that organize every topic. This app runs locally, so
        your settings stay on this machine.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-12">
        <Suspense fallback={<SettingsSkeleton />}>
          <DeepSeekSettingsCard />
        </Suspense>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-line bg-surface/70 p-5">
            <p className="text-sm font-semibold text-ink">Categories</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Add, reorder, or rename the categories shared across meetings.
            </p>
            <Link
              href="/settings/categories"
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-accent/30 hover:bg-white"
            >
              Manage categories
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </section>

          <section className="rounded-2xl border border-line bg-surface/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Resolution order
            </p>
            <ol className="mt-4 space-y-3">
              <li className="flex gap-3 text-sm leading-6 text-ink/85">
                <span className="font-mono text-xs text-accent">01</span>
                <span>A key saved here</span>
              </li>
              <li className="flex gap-3 text-sm leading-6 text-ink/85">
                <span className="font-mono text-xs text-accent">02</span>
                <span>
                  The server&apos;s{" "}
                  <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-xs">
                    DEEPSEEK_API_KEY
                  </code>
                </span>
              </li>
              <li className="flex gap-3 text-sm leading-6 text-ink/85">
                <span className="font-mono text-xs text-accent">03</span>
                <span>No extraction until a key is available</span>
              </li>
            </ol>
          </section>

          <section className="rounded-2xl border border-line bg-white/35 p-5">
            <p className="text-sm font-semibold text-ink">
              About storing the key
            </p>
            <p className="mt-2 text-sm leading-6 text-muted">
              A saved key is kept in this app&apos;s local SQLite database and
              is not returned by the API after saving. It is not separately
              encrypted, and this app has no login. Keep it on a trusted
              machine and restrict access to the project folder.
            </p>
          </section>
        </aside>
      </div>
    </main>
  );
}
