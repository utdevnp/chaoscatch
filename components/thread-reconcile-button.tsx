"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { countLabel } from "@/lib/format";

type ReconcileResponse = {
  result: {
    meetings: number;
    failedMeetings: number;
    targets: number;
    linked: number;
    suggested: number;
  };
  error?: { message?: string };
};

export function ThreadReconcileButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reconcile() {
    setPending(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/threads/reconcile", {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as
        | ReconcileResponse
        | null;

      if (!response.ok || !payload?.result) {
        setError(
          payload?.error?.message ??
            "Conversation links could not be reconciled. Try again.",
        );
        return;
      }

      const result = payload.result;
      const failed =
        result.failedMeetings > 0
          ? ` ${countLabel(result.failedMeetings, "meeting")} could not be checked.`
          : "";
      setMessage(
        `Checked ${countLabel(result.meetings, "meeting")}. Auto-linked ${countLabel(result.linked, "topic")} and added ${countLabel(result.suggested, "suggestion")} for review.${failed}`,
      );
      router.refresh();
    } catch {
      setError("Conversation links could not be reconciled. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={reconcile}
        disabled={pending}
        className="inline-flex min-h-10 items-center justify-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-accent/40 hover:text-accent disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Finding conversation links..." : "Find conversation links"}
      </button>
      {message ? (
        <p className="max-w-xl text-sm leading-6 text-muted" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="max-w-xl text-sm leading-6 text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
