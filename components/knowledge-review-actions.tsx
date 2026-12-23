"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KNOWLEDGE_KIND_LABELS } from "@/lib/knowledge/present";
import { KNOWLEDGE_KINDS, type KnowledgeKind } from "@/lib/db/schema";

export function KnowledgeReviewActions({
  entryId,
  status,
  kind,
  title,
  statement,
  detail,
  people,
  otherEntries,
}: {
  entryId: number;
  status: "draft" | "reviewed";
  kind: KnowledgeKind;
  title: string;
  statement: string;
  detail: string | null;
  people: string[];
  otherEntries: { id: number; title: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [nextKind, setNextKind] = useState<KnowledgeKind>(kind);
  const [nextTitle, setNextTitle] = useState(title);
  const [nextStatement, setNextStatement] = useState(statement);
  const [nextDetail, setNextDetail] = useState(detail ?? "");
  const [nextPeople, setNextPeople] = useState(people.join(", "));

  async function run(
    path: string,
    body: Record<string, unknown>,
    success: string,
  ) {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(path, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not update knowledge.");
        return;
      }

      setNotice(success);
      router.refresh();
    } catch {
      setError("Could not update knowledge.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(
      `/api/knowledge/${entryId}`,
      {
        kind: nextKind,
        title: nextTitle,
        statement: nextStatement,
        detail: nextDetail || null,
        people: nextPeople
          .split(",")
          .map((name) => name.trim())
          .filter(Boolean),
      },
      "Saved.",
    );
  }

  async function handleMerge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const targetId = Number(data.get("targetId"));

    if (!Number.isInteger(targetId) || targetId <= 0) {
      setError("Choose a target to merge into.");
      return;
    }

    await run(`/api/knowledge/${entryId}`, { action: "merge", targetId }, "Merged.");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {status === "draft" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(`/api/knowledge/${entryId}`, { action: "approve" }, "Approved.")
            }
            className="inline-flex min-h-9 items-center rounded-full bg-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:opacity-60"
          >
            Approve
          </button>
        ) : (
          <span className="text-xs font-semibold text-[#1d5c43]">
            Reviewed
          </span>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(`/api/knowledge/${entryId}`, { action: "reject" }, "Rejected.")
          }
          className="inline-flex min-h-9 items-center rounded-full border border-line bg-white px-3.5 text-xs font-semibold text-muted transition-colors hover:border-accent/35 hover:text-ink disabled:opacity-60"
        >
          Reject
        </button>
      </div>

      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="text-sm text-muted" role="status">
          {notice}
        </p>
      ) : null}

      <details className="rounded-xl border border-line bg-white/50">
        <summary className="cursor-pointer list-none px-4 py-3 text-xs font-semibold text-ink">
          Edit knowledge
        </summary>
        <form onSubmit={handleEdit} className="space-y-3 border-t border-line px-4 py-4">
          <label className="block">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              Kind
            </span>
            <select
              value={nextKind}
              onChange={(event) => setNextKind(event.target.value as KnowledgeKind)}
              disabled={busy}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
            >
              {KNOWLEDGE_KINDS.map((entryKind) => (
                <option key={entryKind} value={entryKind}>
                  {KNOWLEDGE_KIND_LABELS[entryKind]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              Title
            </span>
            <input
              value={nextTitle}
              onChange={(event) => setNextTitle(event.target.value)}
              maxLength={160}
              disabled={busy}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              Statement
            </span>
            <textarea
              value={nextStatement}
              onChange={(event) => setNextStatement(event.target.value)}
              maxLength={1200}
              rows={3}
              disabled={busy}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              Detail
            </span>
            <textarea
              value={nextDetail}
              onChange={(event) => setNextDetail(event.target.value)}
              maxLength={3000}
              rows={3}
              disabled={busy}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              People (comma separated)
            </span>
            <input
              value={nextPeople}
              onChange={(event) => setNextPeople(event.target.value)}
              disabled={busy}
              className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
            />
          </label>
          <button
            type="submit"
            disabled={busy || nextTitle.trim().length === 0 || nextStatement.trim().length === 0}
            className="inline-flex min-h-9 items-center rounded-full bg-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:opacity-60"
          >
            Save
          </button>
        </form>
      </details>

      {otherEntries.length > 0 ? (
        <details className="rounded-xl border border-line bg-white/50">
          <summary className="cursor-pointer list-none px-4 py-3 text-xs font-semibold text-ink">
            Merge into another entry
          </summary>
          <form onSubmit={handleMerge} className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-4">
            <select
              name="targetId"
              required
              defaultValue=""
              disabled={busy}
              className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent/50"
            >
              <option value="">Choose target...</option>
              {otherEntries.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.title}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-9 items-center rounded-full bg-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:opacity-60"
            >
              Merge
            </button>
          </form>
        </details>
      ) : null}
    </div>
  );
}
