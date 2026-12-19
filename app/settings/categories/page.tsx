import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { CategoryManager } from "@/components/category-manager";
import { getBackfillStatus, listCategoriesWithUsage } from "@/lib/categories/read";
import { getDb } from "@/lib/db/client";

export const metadata: Metadata = {
  title: "Categories",
};

function CategoriesSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-5">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <span className="block h-5 w-36 animate-pulse rounded-full bg-line/80" />
          <span className="mt-3 block h-4 w-2/3 animate-pulse rounded-full bg-line/70" />
          <span className="mt-5 block h-10 w-full animate-pulse rounded-xl bg-line/60" />
        </div>
        <div className="space-y-3 rounded-2xl border border-line bg-surface p-6">
          {[0, 1, 2, 3].map((item) => (
            <div key={item}>
              <span className="block h-4 w-40 animate-pulse rounded-full bg-line/80" />
              <span className="mt-2 block h-3 w-2/3 animate-pulse rounded-full bg-line/65" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <span className="block h-32 animate-pulse rounded-2xl bg-line/50" />
        <span className="block h-48 animate-pulse rounded-2xl bg-line/50" />
      </div>
    </div>
  );
}

async function CategoriesBody() {
  await io();
  const db = getDb();

  return (
    <CategoryManager
      categories={listCategoriesWithUsage(db)}
      status={getBackfillStatus(db)}
    />
  );
}

export default function CategoriesSettingsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
      <Link
        href="/settings"
        className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-muted transition-colors hover:text-ink"
      >
        <span aria-hidden="true">&larr;</span>
        Settings
      </Link>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-accent">
        Taxonomy
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
        Categories
      </h1>
      <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted">
        One category follows each topic across every meeting. Categories guide
        DeepSeek on new extractions, and you can override any topic by hand.
      </p>

      <div className="mt-8">
        <Suspense fallback={<CategoriesSkeleton />}>
          <CategoriesBody />
        </Suspense>
      </div>
    </main>
  );
}
