"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ItemType } from "@/lib/meetings/item-types";

export function UrgencyToggle({
  type,
  itemId,
  urgent,
}: {
  type: ItemType;
  itemId: number;
  urgent: boolean;
}) {
  const router = useRouter();
  const pendingRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function toggle() {
    if (pendingRef.current) {
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setError(false);

    try {
      const response = await fetch(`/api/items/${type}/${itemId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ urgent: !urgent }),
      });

      if (!response.ok) {
        setError(true);
        return;
      }

      router.refresh();
    } catch {
      setError(true);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={urgent}
        aria-label={
          urgent ? "Remove urgent flag from item" : "Mark item as urgent"
        }
        title={error ? "The urgency could not be updated." : undefined}
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold leading-none transition-colors disabled:cursor-wait disabled:opacity-60 ${
          urgent
            ? "border-[#efd7c9] bg-[#f8ebe3] text-[#a14627]"
            : "border-transparent text-muted hover:border-line hover:bg-white/50"
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-3"
          fill={urgent ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M5 3v18h2v-7h10l-2-3 2-3H7V3z" />
        </svg>
        {urgent ? "Urgent" : "Mark urgent"}
      </button>
      {error ? (
        <span role="alert" className="text-[10px] text-rose-700">
          Failed
        </span>
      ) : null}
    </span>
  );
}
