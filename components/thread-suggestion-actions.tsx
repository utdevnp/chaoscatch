"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ThreadSuggestionActions({
  suggestionId,
}: {
  suggestionId: number;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resolve(decision: "confirm" | "reject") {
    setPending(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/threads/suggestions/${suggestionId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision }),
        },
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(
          payload?.error?.message ??
            "The suggestion could not be resolved. Try again.",
        );
        return;
      }

      router.refresh();
    } catch {
      setError("The suggestion could not be resolved. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => resolve("confirm")}
          disabled={pending}
          className="inline-flex min-h-9 items-center rounded-full bg-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:cursor-wait disabled:opacity-60"
        >
          Confirm link
        </button>
        <button
          type="button"
          onClick={() => resolve("reject")}
          disabled={pending}
          className="inline-flex min-h-9 items-center rounded-full border border-line bg-white px-3.5 text-xs font-semibold text-muted transition-colors hover:border-accent/35 hover:text-ink disabled:cursor-wait disabled:opacity-60"
        >
          Keep separate
        </button>
      </div>
      {error ? (
        <p className="text-xs leading-5 text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
