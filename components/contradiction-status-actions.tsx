"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ContradictionStatusActions({
  contradictionId,
  status,
}: {
  contradictionId: number;
  status: "open" | "resolved" | "dismissed";
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function update(nextStatus: "open" | "resolved" | "dismissed") {
    setPending(true);
    setError(null);

    try {
      const response = await fetch(`/api/contradictions/${contradictionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not update contradiction.");
        return;
      }

      router.refresh();
    } catch {
      setError("Could not update contradiction.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex flex-wrap gap-2">
        {status !== "resolved" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => update("open")}
            className="inline-flex min-h-8 items-center rounded-full bg-ink px-3 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:opacity-60"
          >
            Resolve
          </button>
        ) : null}
        {status !== "dismissed" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => update("dismissed")}
            className="inline-flex min-h-8 items-center rounded-full border border-line bg-white px-3 text-xs font-semibold text-muted transition-colors hover:border-accent/35 hover:text-ink disabled:opacity-60"
          >
            Dismiss
          </button>
        ) : null}
        {status !== "open" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => update("resolved")}
            className="inline-flex min-h-8 items-center rounded-full border border-line bg-white px-3 text-xs font-semibold text-muted transition-colors hover:text-ink disabled:opacity-60"
          >
            Reopen
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="text-xs text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
