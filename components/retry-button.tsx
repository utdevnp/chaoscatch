"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type RetryResponse = {
  error?: { code?: string; message?: string };
};

export function RetryButton({ meetingId }: { meetingId: number }) {
  const router = useRouter();
  const pendingRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function retry() {
    if (pendingRef.current) {
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setError(null);
    setErrorCode(null);

    try {
      const response = await fetch(`/api/meetings/${meetingId}/retry`, {
        method: "POST",
      });
      const data = (await response.json().catch(() => null)) as
        | RetryResponse
        | null;

      if (
        response.ok ||
        response.status === 409 ||
        response.status === 502
      ) {
        router.refresh();
        return;
      }

      setError(
        data?.error?.message ??
          "The extraction could not be retried. Try again.",
      );
      setErrorCode(data?.error?.code ?? null);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setErrorCode(null);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={retry}
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center gap-2.5 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? (
          <>
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
            />
            Extracting&hellip;
          </>
        ) : (
          "Try extraction again"
        )}
      </button>
      {pending ? (
        <p className="mt-2 text-xs text-muted" role="status">
          This can take up to a minute. Keep this page open.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          <span className="block">{error}</span>
          {errorCode === "CONFIGURATION_ERROR" ? (
            <Link
              href="/settings"
              className="mt-1 inline-flex items-center gap-1.5 font-semibold underline decoration-rose-700/30 underline-offset-4 hover:decoration-rose-700"
            >
              Open Settings
              <span aria-hidden="true">&rarr;</span>
            </Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
