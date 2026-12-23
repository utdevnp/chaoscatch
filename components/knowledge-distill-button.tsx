"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { countLabel } from "@/lib/format";

type DistillResponse = {
  result: {
    meetings: number;
    proposed: number;
    grounded: number;
    created: number;
  };
  error?: { message?: string };
};

export function KnowledgeDistillButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function distill() {
    setPending(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/knowledge/backfill", {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as
        | DistillResponse
        | null;

      if (!response.ok || !payload?.result) {
        setError(
          payload?.error?.message ??
            "Knowledge could not be distilled. Try again.",
        );
        return;
      }

      const result = payload.result;
      setMessage(
        `Checked ${countLabel(result.meetings, "meeting")}. Added ${countLabel(result.created, "draft")}${result.grounded > result.created ? ` (${result.grounded} grounded)` : ""}.`,
      );
      router.refresh();
    } catch {
      setError("Knowledge could not be distilled. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={distill}
        disabled={pending}
        className="inline-flex min-h-10 items-center justify-center rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-accent disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Distilling knowledge..." : "Distill knowledge"}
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
