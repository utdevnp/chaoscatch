"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type ThreadTopic = {
  id: number;
  slug: string;
  name: string;
  linkSource: "initial" | "ai" | "manual";
  linkConfidence: "high" | "medium" | "low" | null;
  linkReason: string | null;
};

type ThreadOption = {
  id: number;
  title: string;
};

export function ThreadManager({
  threadId,
  title,
  topicCount,
  topics,
  threads,
}: {
  threadId: number;
  title: string;
  topicCount: number;
  topics: ThreadTopic[];
  threads: ThreadOption[];
}) {
  const router = useRouter();
  const [nextTitle, setNextTitle] = useState(title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const otherThreads = threads.filter((thread) => thread.id !== threadId);

  async function submit(request: Promise<Response>) {
    setBusy(true);
    setError(null);

    try {
      const response = await request;

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(
          payload?.error?.message ??
            "The conversation could not be updated. Try again.",
        );
        return null;
      }

      return (await response.json().catch(() => null)) as unknown;
    } catch {
      setError("The conversation could not be updated. Try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await submit(
      fetch(`/api/threads/${threadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: nextTitle }),
      }),
    );

    if (response !== null) {
      router.refresh();
    }
  }

  async function handleMove(
    event: FormEvent<HTMLFormElement>,
    topicSlug: string,
  ) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const targetThreadId = Number(data.get("threadId"));

    if (!Number.isInteger(targetThreadId) || targetThreadId <= 0) {
      setError("Choose a conversation to move this topic into.");
      return;
    }

    const response = await submit(
      fetch(`/api/topics/${topicSlug}/thread`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "move", threadId: targetThreadId }),
      }),
    );

    if (response === null) {
      return;
    }

    if (topicCount === 1) {
      router.push(`/threads/${targetThreadId}`);
    } else {
      router.refresh();
    }
  }

  async function handleSplit(topicSlug: string) {
    const response = await submit(
      fetch(`/api/topics/${topicSlug}/thread`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "split" }),
      }),
    );

    if (
      response &&
      typeof response === "object" &&
      "threadId" in response &&
      typeof response.threadId === "number"
    ) {
      router.push(`/threads/${response.threadId}`);
    }
  }

  return (
    <details className="mt-8 rounded-2xl border border-line bg-surface">
      <summary className="cursor-pointer list-none px-5 py-4 text-sm font-semibold text-ink marker:content-none [&::-webkit-details-marker]:hidden">
        Manage this conversation
      </summary>
      <div className="border-t border-line px-5 py-5">
        <form onSubmit={handleRename} className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              Conversation title
            </span>
            <input
              value={nextTitle}
              onChange={(event) => setNextTitle(event.target.value)}
              maxLength={160}
              disabled={busy}
              className="mt-1.5 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
            />
          </label>
          <button
            type="submit"
            disabled={busy || nextTitle.trim().length === 0}
            className="inline-flex min-h-10 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-accent/40 hover:text-accent disabled:opacity-50"
          >
            Save title
          </button>
        </form>

        <div className="mt-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Topics in this conversation
          </p>
          <ul className="mt-3 space-y-2">
            {topics.map((topic) => (
              <li
                key={topic.id}
                className="rounded-xl border border-line bg-white px-3 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-ink">{topic.name}</p>
                  {topicCount > 1 ? (
                    <button
                      type="button"
                      onClick={() => handleSplit(topic.slug)}
                      disabled={busy}
                      className="text-xs font-semibold text-muted transition-colors hover:text-accent disabled:opacity-50"
                    >
                      Split into new conversation
                    </button>
                  ) : null}
                </div>
                {topic.linkSource !== "initial" ? (
                  <p className="mt-1 text-[11px] leading-5 text-muted">
                    {topic.linkSource === "ai"
                      ? `AI-linked${topic.linkConfidence ? ` (${topic.linkConfidence})` : ""}`
                      : "Moved manually"}
                    {topic.linkReason ? ` — ${topic.linkReason}` : ""}
                  </p>
                ) : null}
                {otherThreads.length > 0 ? (
                  <form
                    onSubmit={(event) => handleMove(event, topic.slug)}
                    className="mt-2 flex items-center gap-2"
                  >
                    <select
                      name="threadId"
                      required
                      defaultValue=""
                      disabled={busy}
                      className="min-w-0 flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent/50"
                      aria-label={`Move ${topic.name} to another conversation`}
                    >
                      <option value="">Move to conversation...</option>
                      {otherThreads.map((thread) => (
                        <option key={thread.id} value={thread.id}>
                          {thread.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex min-h-8 items-center rounded-full bg-ink px-3 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:opacity-50"
                    >
                      Move
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-5 text-muted">
            Moving the only topic in this conversation merges it into the
            target conversation. Splitting keeps the topic&apos;s history
            while creating a new conversation for it.
          </p>
        </div>

        {error ? (
          <p className="mt-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </details>
  );
}
