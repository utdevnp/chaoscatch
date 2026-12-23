"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  formatDate,
  formatMeetingDateLabel,
} from "@/lib/format";

export function MeetingDateEditor({
  meetingId,
  meetingDate,
  createdAt,
}: {
  meetingId: number;
  meetingDate: string | null;
  createdAt: Date;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(meetingDate ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = meetingDate
    ? formatMeetingDateLabel(meetingDate, createdAt)
    : `Date not stated · added ${formatDate(createdAt)}`;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await fetch(`/api/meetings/${meetingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingDate: value || null }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "The date could not be saved.");
        return;
      }

      setEditing(false);
      router.refresh();
    } catch {
      setError("The date could not be saved.");
    } finally {
      setPending(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          {label}
        </span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="text-[11px] font-semibold text-muted underline decoration-line underline-offset-2 transition-colors hover:text-accent"
        >
          {meetingDate ? "Edit date" : "Set date"}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={save}
      className="flex flex-wrap items-center gap-2"
      aria-label="Edit meeting date"
    >
      <label>
        <span className="sr-only">Meeting date</span>
        <input
          type="date"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={pending}
          className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent/50"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-8 items-center rounded-full bg-ink px-3 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:opacity-50"
      >
        {pending ? "Saving..." : "Save"}
      </button>
      <button
        type="button"
        onClick={() => {
          setValue(meetingDate ?? "");
          setEditing(false);
          setError(null);
        }}
        disabled={pending}
        className="text-xs font-semibold text-muted transition-colors hover:text-ink disabled:opacity-50"
      >
        Cancel
      </button>
      {error ? (
        <p className="w-full text-xs text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
