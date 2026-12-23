import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { ContradictionDetectButton } from "@/components/contradiction-detect-button";
import { ContradictionStatusActions } from "@/components/contradiction-status-actions";
import { MeetingListSkeleton } from "@/components/skeletons";
import { getDb } from "@/lib/db/client";
import { countLabel, meetingTitle } from "@/lib/format";
import { confidenceTierClass } from "@/lib/knowledge/present";
import { listContradictions } from "@/lib/contradictions/read";

export const metadata: Metadata = {
  title: "Contradictions",
};

type SearchParams = Promise<{ status?: string | string[] | undefined }>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function dateText(value: string | null): string {
  return value ?? "Date not stated";
}

async function ContradictionsScreen({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const statusValue = first(params.status);

  await io();
  const db = getDb();
  const all = listContradictions(db);
  const status =
    statusValue === "open" ||
    statusValue === "resolved" ||
    statusValue === "dismissed"
      ? statusValue
      : null;
  const filtered = status
    ? all.filter((contradiction) => contradiction.status === status)
    : all;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            {countLabel(all.length, "contradiction")} recorded
          </p>
        </div>
        <ContradictionDetectButton />
      </div>

      <form method="get" action="/contradictions" className="flex flex-wrap gap-3">
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-full border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
        >
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
        <button
          type="submit"
          className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-accent/40 hover:text-accent"
        >
          Apply
        </button>
      </form>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white/35 px-6 py-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            No contradictions
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.035em] text-ink">
            {all.length === 0
              ? "Detect contradictions across your meetings."
              : "No contradictions match this status."}
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
            {all.length === 0
              ? "The detector compares statements on the same topic by the same person across meetings and flags real conflicts with an explanation."
              : "Try choosing a different status."}
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {filtered.map((contradiction) => (
            <li
              key={contradiction.id}
              className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center gap-2">
                {contradiction.threadId ? (
                  <Link
                    href={`/threads/${contradiction.threadId}`}
                    className="text-sm font-semibold text-ink hover:text-accent"
                  >
                    {contradiction.topicName}
                  </Link>
                ) : (
                  <span className="text-sm font-semibold text-ink">
                    {contradiction.topicName}
                  </span>
                )}
                <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-[10px] font-semibold text-muted">
                  {contradiction.person}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${confidenceTierClass(contradiction.confidence)}`}
                >
                  {contradiction.confidence}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                    contradiction.status === "open"
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : contradiction.status === "resolved"
                        ? "border-[#d4e3d8] bg-[#e5f0e9] text-[#1d5c43]"
                        : "border-line bg-white/60 text-muted"
                  }`}
                >
                  {contradiction.status}
                </span>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-white p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Earlier / A
                  </p>
                  {contradiction.meetingAId ? (
                    <Link
                      href={`/meetings/${contradiction.meetingAId}`}
                      className="mt-1 inline-block text-xs font-semibold text-sky-800 hover:underline"
                    >
                      {meetingTitle(contradiction.meetingATitle)}
                    </Link>
                  ) : null}
                  <p className="mt-1 text-xs text-muted">
                    {dateText(contradiction.meetingADate)}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-ink">
                    {contradiction.statementA}
                  </p>
                  {contradiction.quoteA ? (
                    <p className="mt-2 text-xs italic leading-5 text-muted">
                      “{contradiction.quoteA}”
                    </p>
                  ) : null}
                </div>
                <div className="rounded-xl border border-line bg-white p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Later / B
                  </p>
                  {contradiction.meetingBId ? (
                    <Link
                      href={`/meetings/${contradiction.meetingBId}`}
                      className="mt-1 inline-block text-xs font-semibold text-sky-800 hover:underline"
                    >
                      {meetingTitle(contradiction.meetingBTitle)}
                    </Link>
                  ) : null}
                  <p className="mt-1 text-xs text-muted">
                    {dateText(contradiction.meetingBDate)}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-ink">
                    {contradiction.statementB}
                  </p>
                  {contradiction.quoteB ? (
                    <p className="mt-2 text-xs italic leading-5 text-muted">
                      “{contradiction.quoteB}”
                    </p>
                  ) : null}
                </div>
              </div>

              <p className="mt-4 text-sm leading-6 text-muted">
                <span className="font-semibold text-ink/80">How they contradict: </span>
                {contradiction.explanation}
              </p>

              <div className="mt-4">
                <ContradictionStatusActions
                  contradictionId={contradiction.id}
                  status={contradiction.status}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ContradictionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
        Same topic · same person · conflicting positions
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
        Contradictions
      </h1>
      <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted">
        Spot where the same person recorded conflicting positions on the same
        topic across meetings, with the exact statements, quotes, and an
        explanation of the conflict.
      </p>
      <div className="mt-8">
        <Suspense fallback={<MeetingListSkeleton />}>
          <ContradictionsScreen searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
