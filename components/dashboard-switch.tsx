import Link from "next/link";
import { categoryToneStyles } from "@/lib/categories/tone";
import { buildDashboardHref } from "@/lib/dashboard-filters";
import type { ItemType } from "@/lib/meetings/item-types";
import type { DashboardSwitchEntry } from "@/lib/meetings/read";

function hrefFor(
  entry: DashboardSwitchEntry,
  activeType: ItemType | null,
  activeName: string | null,
  activeDate: string | null,
): string {
  return buildDashboardHref({
    show: entry.kind === "all" ? "all" : entry.key,
    type: activeType,
    name: activeName,
    date: activeDate,
  });
}

export function DashboardSwitch({
  entries,
  activeType,
  activeName,
  activeDate,
}: {
  entries: DashboardSwitchEntry[];
  activeType: ItemType | null;
  activeName: string | null;
  activeDate: string | null;
}) {
  const firstAutomaticIndex = entries.findIndex(
    (entry) => entry.kind === "urges",
  );

  return (
    <nav
      aria-label="Filter the dashboard"
      className="mt-7 max-w-full overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="inline-flex items-center gap-0.5 rounded-full border border-line bg-[#ebe7dd] p-1">
        {entries.map((entry, index) => {
          const automatic = entry.kind === "urges";
          const showDivider = automatic && index === firstAutomaticIndex;

          const tone = entry.tone
            ? categoryToneStyles[entry.tone]
            : null;
          const emphasis =
            entry.kind === "urges"
              ? entry.active
                ? "bg-[#f8ebe3] text-[#a14627] shadow-[0_1px_3px_rgba(23,35,29,0.08),inset_0_1px_0_#fff]"
                : "text-[#a14627]"
              : entry.active
                ? "bg-surface text-ink shadow-[0_1px_3px_rgba(23,35,29,0.08),inset_0_1px_0_#fff]"
                : "text-muted hover:text-ink";

          return (
            <span key={entry.key} className="inline-flex shrink-0 items-center">
              {showDivider ? (
                <span
                  aria-hidden="true"
                  className="mx-1 h-5 w-px bg-[#cfc9bc]"
                />
              ) : null}
              <Link
                href={hrefFor(entry, activeType, activeName, activeDate)}
                aria-current={entry.active ? "page" : undefined}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold leading-none transition-colors ${emphasis}`}
              >
                {tone ? (
                  <span
                    aria-hidden="true"
                    className={`size-[5px] rounded-full ${tone.dot}`}
                  />
                ) : null}
                {entry.label}
                <span
                  className={`rounded-full border px-1.5 py-0.5 font-mono text-[8px] font-medium leading-none ${
                    entry.active
                      ? entry.kind === "urges"
                        ? "border-[#efd7c9] bg-[#fbeee6] text-[#a14627]"
                        : "border-[#d4e3d8] bg-accent-soft text-accent"
                      : "border-line/80 bg-white/30 text-muted"
                  }`}
                >
                  {entry.count}
                </span>
              </Link>
            </span>
          );
        })}
      </div>
    </nav>
  );
}
