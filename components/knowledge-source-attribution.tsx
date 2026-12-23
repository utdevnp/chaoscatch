"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function KnowledgeSourceAttribution({
  sourceId,
  speaker,
  timestamp,
  itemType,
  itemId,
}: {
  sourceId: number;
  speaker: string | null;
  timestamp: string | null;
  itemType: "question" | "plan" | "decision" | "action" | null;
  itemId: number | null;
}) {
  const router = useRouter();
  const [nextSpeaker, setNextSpeaker] = useState(speaker ?? "");
  const [nextTimestamp, setNextTimestamp] = useState(timestamp ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await fetch(`/api/knowledge/sources/${sourceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          speaker: nextSpeaker || null,
          timestamp: nextTimestamp || null,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not update attribution.");
        return;
      }

      router.refresh();
    } catch {
      setError("Could not update attribution.");
    } finally {
      setPending(false);
    }
  }

  const editable = itemType && itemId;

  if (!editable) {
    return (
      <p className="text-[11px] italic leading-5 text-muted">
        Source link no longer available.
      </p>
    );
  }

  return (
    <details className="mt-2 rounded-lg border border-line bg-white/50">
      <summary className="cursor-pointer list-none px-3 py-2 text-[11px] font-semibold text-muted">
        Edit who said this
      </summary>
      <form onSubmit={save} className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Speaker</span>
          <input
            value={nextSpeaker}
            onChange={(event) => setNextSpeaker(event.target.value)}
            placeholder="Speaker"
            maxLength={100}
            disabled={pending}
            className="w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent/50"
          />
        </label>
        <label>
          <span className="sr-only">Timestamp</span>
          <input
            value={nextTimestamp}
            onChange={(event) => setNextTimestamp(event.target.value)}
            placeholder="mm:ss"
            maxLength={60}
            disabled={pending}
            className="w-24 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent/50"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-8 items-center rounded-full bg-ink px-3 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:opacity-60"
        >
          Save
        </button>
      </form>
      {error ? (
        <p className="px-3 pb-2 text-xs text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </details>
  );
}
