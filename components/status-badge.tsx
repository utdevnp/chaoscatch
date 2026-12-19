import type { MeetingStatus } from "@/lib/db/schema";
import { statusLabel } from "@/lib/format";

const styles: Record<MeetingStatus, string> = {
  ready: "bg-accent-soft text-accent ring-accent/10",
  processing: "bg-amber-50 text-amber-900 ring-amber-700/10",
  failed: "bg-rose-50 text-rose-800 ring-rose-700/10",
};

const dots: Record<MeetingStatus, string> = {
  ready: "bg-accent",
  processing: "animate-pulse bg-amber-600",
  failed: "bg-rose-500",
};

export function StatusBadge({ status }: { status: MeetingStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ring-1 ring-inset ${styles[status]}`}
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${dots[status]}`}
      />
      {statusLabel(status)}
    </span>
  );
}
