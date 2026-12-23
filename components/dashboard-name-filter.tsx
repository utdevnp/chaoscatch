"use client";

import { useRouter } from "next/navigation";
import { buildDashboardHref } from "@/lib/dashboard-filters";
import type { ItemType } from "@/lib/meetings/item-types";

export function DashboardNameFilter({
  nameOptions,
  selectedName,
  scopeKey,
  activeType,
  activeDate,
}: {
  nameOptions: string[];
  selectedName: string | null;
  scopeKey: string;
  activeType: ItemType | null;
  activeDate: string | null;
}) {
  const router = useRouter();

  return (
    <div className="flex min-w-0 items-center gap-2">
      <label
        htmlFor="dashboard-name-filter"
        className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted"
      >
        Name
      </label>
      <select
        id="dashboard-name-filter"
        value={selectedName ?? ""}
        onChange={(event) =>
          router.push(
            buildDashboardHref({
              show: scopeKey,
              type: activeType,
              name: event.target.value || null,
              date: activeDate,
            }),
            { scroll: false },
          )
        }
        title="Match people in Said by, Responsible, or Involved"
        className="min-h-8 max-w-[min(260px,calc(100vw-6rem))] rounded-full border border-line bg-white/40 px-3 text-xs font-medium text-ink outline-none transition-colors hover:border-accent/30 focus:border-accent/50"
      >
        <option value="">All names</option>
        {nameOptions.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
