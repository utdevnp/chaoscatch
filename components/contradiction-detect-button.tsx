"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { countLabel } from "@/lib/format";

type DetectResponse = {
  result: { candidates: number; contradictions: number };
  error?: { message?: string };
};

export function ContradictionDetectButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function detect() {
    setPending(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/contradictions/backfill", {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as
        | DetectResponse
        | null;

      if (!response.ok || !payload?.result) {
        setError(
          payload?.error?.message ??
            "Contradictions could not be detected. Try again.",
        );
        return;
      }

      const result = payload.result;
      setMessage(
        `Compared ${countLabel(result.candidates, "pair")} and found ${countLabel(result.contradictions, "contradiction")}.`,
      );
      router.refresh();
    } catch {
      setError("Contradictions could not be detected. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={detect}
        disabled={pending}
        className="inline-flex min-h-10 items-center justify-center rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-accent disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Detecting contradictions..." : "Detect contradictions"}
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
