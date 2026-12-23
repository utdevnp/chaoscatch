import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { DashboardItemRow } from "@/components/dashboard-item-row";
import { DashboardFilters } from "@/components/dashboard-filters";
import {
  DashboardSearchForm,
  DashboardSearchResults,
} from "@/components/dashboard-search";
import { DashboardSwitch } from "@/components/dashboard-switch";
import { DashboardSkeleton } from "@/components/skeletons";
import { categoryToneStyles } from "@/lib/categories/tone";
import { getDb } from "@/lib/db/client";
import { countLabel } from "@/lib/format";
import { getDashboardView } from "@/lib/meetings/read";

export const metadata: Metadata = {
  title: "Dashboard",
};

type DashboardSearchParams = Promise<{
  show?: string | string[] | undefined;
  type?: string | string[] | undefined;
  name?: string | string[] | undefined;
  date?: string | string[] | undefined;
  search?: string | string[] | undefined;
}>;

async function DashboardBody({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const params = await searchParams;
  const requested = Array.isArray(params.show) ? params.show[0] : params.show;
  const requestedType = Array.isArray(params.type)
    ? params.type[0]
    : params.type;
  const requestedName = Array.isArray(params.name)
    ? params.name[0]
    : params.name;
  const requestedDate = Array.isArray(params.date)
    ? params.date[0]
    : params.date;
  const requestedSearch = Array.isArray(params.search)
    ? params.search[0]
    : params.search;
  const searchQuery = (requestedSearch ?? "").trim();

  await io();

  const db = getDb();
  const view = getDashboardView(db, {
    show: requested,
    type: requestedType,
    name: requestedName,
    date: requestedDate,
  });
  const { activeFilter } = view;
  const scopeTitle =
    activeFilter.kind === "all" ? "All categories" : activeFilter.label;
  const tone = activeFilter.category
    ? categoryToneStyles[activeFilter.category.tone]
    : null;
  const emptyDescription =
    view.activeType !== null ||
    view.activeName !== null ||
    view.activeDate !== null
      ? "No items match these filters."
      : activeFilter.kind === "urges"
        ? "Nothing is flagged urgent right now."
        : activeFilter.kind === "category"
          ? "This category has no items yet."
          : "No items in this view yet.";

  return (
    <>
      <DashboardSearchForm defaultValue={searchQuery} />
      <DashboardSearchResults db={db} query={searchQuery} />
      <DashboardSwitch
        entries={view.switchEntries}
        activeType={view.activeType}
        activeName={view.activeName}
        activeDate={view.activeDate}
      />
      <DashboardFilters
        typeFilters={view.typeFilters}
        dateFilters={view.dateFilters}
        nameOptions={view.nameOptions}
        activeName={view.activeName}
        activeType={view.activeType}
        activeDate={view.activeDate}
        scopeKey={view.scopeKey}
      />

      <div className="mt-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <p className="flex max-w-3xl flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-muted">
          {tone ? (
            <span
              aria-hidden="true"
              className={`size-2 shrink-0 rounded-full ${tone.dot}`}
            />
          ) : null}
          <span className="font-semibold text-ink">{scopeTitle}</span>
          {activeFilter.kind !== "all" ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{activeFilter.description}</span>
            </>
          ) : null}
        </p>
        <p className="shrink-0 text-xs text-muted">
          {countLabel(view.items.length, "item")} from{" "}
          {countLabel(view.meetingCount, "meeting")}
        </p>
      </div>

      {view.items.length > 0 ? (
        <div className="mt-5 divide-y divide-line/75 overflow-hidden rounded-2xl border border-line bg-surface">
          {view.items.map((item) => (
            <DashboardItemRow key={`${item.type}-${item.id}`} item={item} />
          ))}
        </div>
      ) : view.totalItemCount === 0 ? (
        <section className="mt-5 rounded-2xl border border-dashed border-line bg-white/35 px-6 py-12 text-center sm:px-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Your dashboard starts here
          </p>
          <h2 className="mt-3 text-balance text-2xl font-semibold tracking-[-0.035em] text-ink">
            Add a meeting to fill the list.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-pretty text-sm leading-6 text-muted">
            Cahos Catch will extract actions, decisions, plans, and questions
            with their owners, dates, and source context.
          </p>
          <Link
            href="/meetings/new"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-accent"
          >
            Add your first meeting
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </section>
      ) : (
        <section className="mt-5 rounded-2xl border border-dashed border-line bg-white/35 px-6 py-12 text-center">
          <h2 className="text-2xl font-semibold tracking-[-0.035em] text-ink">
            No items in this view yet.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
            {emptyDescription}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-accent/30"
          >
            View all items
          </Link>
        </section>
      )}
    </>
  );
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Across meetings
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
            Dashboard
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted">
            Every action, decision, plan, and open question in one list.
            Filter by category, type, name, date, or urgency.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href="/threads"
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-accent"
          >
            Conversations
          </Link>
          <Link
            href="/settings/categories"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface/70 px-4 text-sm font-semibold text-ink transition-colors hover:border-accent/30 hover:bg-surface"
          >
            Manage categories
          </Link>
        </div>
      </div>

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardBody searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
