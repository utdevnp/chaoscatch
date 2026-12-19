"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { categoryToneStyles } from "@/lib/categories/tone";
import type { BackfillStatus } from "@/lib/categories/read";
import type { CategoryWithUsage } from "@/lib/categories/types";
import { countLabel } from "@/lib/format";

type ClassificationResult = {
  result: {
    classifiedTopics: number;
    remainingFallbackTopics: number;
    enrichedItems: number;
    remainingUnprocessedItems: number;
  };
};

async function responseMessage(response: Response, fallback: string) {
  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string } }
    | null;

  return payload?.error?.message ?? fallback;
}

function IconArrow({ direction }: { direction: "up" | "down" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      {direction === "up" ? (
        <path d="m6 14 6-6 6 6" />
      ) : (
        <path d="m6 10 6 6 6-6" />
      )}
    </svg>
  );
}

export function CategoryManager({
  categories,
  status,
}: {
  categories: CategoryWithUsage[];
  status: BackfillStatus;
}) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const movable = categories.filter((category) => !category.isFallback);

  function startEdit(category: CategoryWithUsage) {
    setEditingId(category.id);
    setEditName(category.name);
    setEditDescription(category.description ?? "");
    setError(null);
    setNotice(null);
  }

  async function addCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newName.trim() || pending) {
      return;
    }

    setPending("add");
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: newName,
          description: newDescription,
        }),
      });

      if (!response.ok) {
        setError(
          await responseMessage(response, "The category could not be created."),
        );
        return;
      }

      setNewName("");
      setNewDescription("");
      setNotice("Category created.");
      router.refresh();
    } catch {
      setError("The category could not be created.");
    } finally {
      setPending(null);
    }
  }

  async function saveEdit(
    event: React.FormEvent<HTMLFormElement>,
    category: CategoryWithUsage,
  ) {
    event.preventDefault();
    setPending(`edit-${category.id}`);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/categories/${category.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: editName,
          description: editDescription,
        }),
      });

      if (!response.ok) {
        setError(
          await responseMessage(response, "The category could not be saved."),
        );
        return;
      }

      setEditingId(null);
      setNotice("Category updated.");
      router.refresh();
    } catch {
      setError("The category could not be saved.");
    } finally {
      setPending(null);
    }
  }

  async function removeCategory(category: CategoryWithUsage) {
    if (pending || category.isFallback || category.topicCount > 0) {
      return;
    }

    if (
      !window.confirm(
        `Delete the "${category.name}" category? This cannot be undone.`,
      )
    ) {
      return;
    }

    setPending(`delete-${category.id}`);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/categories/${category.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        setError(
          await responseMessage(response, "The category could not be deleted."),
        );
        return;
      }

      setNotice("Category deleted.");
      router.refresh();
    } catch {
      setError("The category could not be deleted.");
    } finally {
      setPending(null);
    }
  }

  async function moveCategory(category: CategoryWithUsage, direction: -1 | 1) {
    if (pending) {
      return;
    }

    const index = movable.findIndex((item) => item.id === category.id);
    const target = index + direction;

    if (index < 0 || target < 0 || target >= movable.length) {
      return;
    }

    const reordered = [...movable];
    [reordered[index], reordered[target]] = [
      reordered[target],
      reordered[index],
    ];

    setPending(`order-${category.id}`);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/categories/order", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids: reordered.map((item) => item.id) }),
      });

      if (!response.ok) {
        setError(
          await responseMessage(response, "The category order could not be saved."),
        );
        return;
      }

      router.refresh();
    } catch {
      setError("The category order could not be saved.");
    } finally {
      setPending(null);
    }
  }

  async function classifyExisting() {
    if (pending) {
      return;
    }

    setPending("classify");
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/categories/classify", {
        method: "POST",
      });

      if (!response.ok) {
        setError(
          await responseMessage(
            response,
            "DeepSeek could not classify the existing records.",
          ),
        );
        return;
      }

      const payload = (await response.json()) as ClassificationResult;
      setNotice(
        `Classified ${countLabel(payload.result.classifiedTopics, "topic")} and enriched ${countLabel(payload.result.enrichedItems, "item")}.${payload.result.remainingFallbackTopics > 0 || payload.result.remainingUnprocessedItems > 0 ? " Some entries still need attention." : ""}`,
      );
      router.refresh();
    } catch {
      setError("DeepSeek could not classify the existing records.");
    } finally {
      setPending(null);
    }
  }

  const needsWork =
    status.unclassifiedTopics > 0 || status.unprocessedItems > 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-12">
      <div className="space-y-5">
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-900"
          >
            {error}
          </div>
        ) : null}
        {notice ? (
          <div
            role="status"
            className="rounded-xl border border-accent/15 bg-accent-soft px-4 py-3 text-sm leading-6 text-accent"
          >
            {notice}
          </div>
        ) : null}

        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold tracking-[-0.025em] text-ink">
            Add a category
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Categories are shared by every meeting. Use a short name and a
            description that helps the model classify new topics.
          </p>
          <form onSubmit={addCategory} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] sm:items-end">
            <div>
              <label
                htmlFor="new-category-name"
                className="text-[10px] font-semibold uppercase tracking-[0.13em] text-muted"
              >
                Name
              </label>
              <input
                id="new-category-name"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                maxLength={60}
                required
                disabled={pending !== null}
                className="mt-1.5 min-h-10 w-full rounded-xl border border-line bg-white/60 px-3 text-sm text-ink outline-none focus:border-accent/50"
                placeholder="e.g. Release readiness"
              />
            </div>
            <div>
              <label
                htmlFor="new-category-description"
                className="text-[10px] font-semibold uppercase tracking-[0.13em] text-muted"
              >
                Description
              </label>
              <input
                id="new-category-description"
                value={newDescription}
                onChange={(event) => setNewDescription(event.target.value)}
                maxLength={280}
                disabled={pending !== null}
                className="mt-1.5 min-h-10 w-full rounded-xl border border-line bg-white/60 px-3 text-sm text-ink outline-none focus:border-accent/50"
                placeholder="What belongs here?"
              />
            </div>
            <button
              type="submit"
              disabled={pending !== null || !newName.trim()}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-45"
            >
              {pending === "add" ? "Adding..." : "Add category"}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-line bg-surface">
          <div className="border-b border-line/80 px-5 py-4 sm:px-6">
            <h2 className="text-lg font-semibold tracking-[-0.025em] text-ink">
              Categories
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Every category appears here. The Dashboard switch only shows
              categories that have items. Categories in use cannot be deleted;
              Uncategorized is the protected fallback and stays last.
            </p>
          </div>
          <ul className="divide-y divide-line/70">
            {categories.map((category) => {
              const tone = categoryToneStyles[category.tone];
              const movableIndex = movable.findIndex(
                (item) => item.id === category.id,
              );
              const editing = editingId === category.id;

              return (
                <li key={category.id} className="px-5 py-4 sm:px-6">
                  {editing ? (
                    <form
                      onSubmit={(event) => saveEdit(event, category)}
                      className="space-y-3"
                    >
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`category-name-${category.id}`}
                            className="text-[10px] font-semibold uppercase tracking-[0.13em] text-muted"
                          >
                            Name
                          </label>
                          <input
                            id={`category-name-${category.id}`}
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            maxLength={60}
                            required
                            disabled={pending === `edit-${category.id}`}
                            className="mt-1.5 min-h-10 w-full rounded-xl border border-line bg-white/60 px-3 text-sm text-ink outline-none focus:border-accent/50"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`category-description-${category.id}`}
                            className="text-[10px] font-semibold uppercase tracking-[0.13em] text-muted"
                          >
                            Description
                          </label>
                          <input
                            id={`category-description-${category.id}`}
                            value={editDescription}
                            onChange={(event) =>
                              setEditDescription(event.target.value)
                            }
                            maxLength={280}
                            disabled={pending === `edit-${category.id}`}
                            className="mt-1.5 min-h-10 w-full rounded-xl border border-line bg-white/60 px-3 text-sm text-ink outline-none focus:border-accent/50"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={pending !== null || !editName.trim()}
                          className="inline-flex min-h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {pending === `edit-${category.id}`
                            ? "Saving..."
                            : "Save changes"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          disabled={pending === `edit-${category.id}`}
                          className="inline-flex min-h-9 items-center rounded-full border border-line px-4 text-xs font-semibold text-ink transition-colors hover:border-accent/30"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={`size-2.5 rounded-full ${tone.dot}`}
                          />
                          <h3 className="text-sm font-semibold text-ink">
                            {category.name}
                          </h3>
                          {category.isFallback ? (
                            <span className="rounded-full border border-line bg-white/60 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">
                              Protected fallback
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">
                          {category.description ??
                            (category.isFallback ? (
                              "Topics with no assigned category."
                            ) : (
                              <span className="italic">
                                No description yet.
                              </span>
                            ))}
                        </p>
                        <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.11em] text-muted/80">
                          {countLabel(category.topicCount, "topic")}
                        </p>
                      </div>

                      {!category.isFallback ? (
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => moveCategory(category, -1)}
                            disabled={
                              pending !== null ||
                              movableIndex <= 0
                            }
                            aria-label={`Move ${category.name} up`}
                            title="Move up"
                            className="flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <IconArrow direction="up" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveCategory(category, 1)}
                            disabled={
                              pending !== null ||
                              movableIndex < 0 ||
                              movableIndex >= movable.length - 1
                            }
                            aria-label={`Move ${category.name} down`}
                            title="Move down"
                            className="flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <IconArrow direction="down" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(category)}
                            disabled={pending !== null}
                            className="min-h-8 rounded-full border border-line px-3 text-[11px] font-semibold text-ink transition-colors hover:border-accent/30 disabled:opacity-40"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCategory(category)}
                            disabled={pending !== null || category.topicCount > 0}
                            title={
                              category.topicCount > 0
                                ? "Move topics out of this category before deleting it."
                                : "Delete category"
                            }
                            className="min-h-8 rounded-full border border-line px-3 text-[11px] font-semibold text-rose-700 transition-colors hover:border-rose-200 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="rounded-2xl border border-line bg-surface p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            Automatic views
          </p>
          <p className="mt-3 text-sm leading-6 text-ink/85">
            <span className="font-semibold">Action items</span> and{" "}
            <span className="font-semibold">Urges</span> are not categories.
            They are automatic filters on the Dashboard.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted">
            Urgency is marked per item and can be toggled from any item card.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-white/35 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            DeepSeek cleanup
          </p>
          {needsWork ? (
            <p className="mt-3 text-sm leading-6 text-ink/85">
              {status.unclassifiedTopics > 0
                ? `${countLabel(status.unclassifiedTopics, "topic")} still need a category. `
                : ""}
              {status.unprocessedItems > 0
                ? `${countLabel(status.unprocessedItems, "item")} still need people, timing, or urgency details.`
                : ""}
            </p>
          ) : (
            <p className="mt-3 text-sm leading-6 text-ink/85">
              Everything has a category and every existing item has its
              people, timing, and urgency details.
            </p>
          )}
          <button
            type="button"
            onClick={() => void classifyExisting()}
            disabled={pending !== null}
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-full border border-line px-4 text-xs font-semibold text-ink transition-colors hover:border-accent/30 hover:bg-surface disabled:cursor-wait disabled:opacity-50"
          >
            {pending === "classify"
              ? "Classifying..."
              : "Classify & enrich existing records"}
          </button>
          <p className="mt-3 text-xs leading-5 text-muted">
            Uses your saved DeepSeek key. Manual categories and urgency marks
            are preserved.
          </p>
          <Link
            href="/settings"
            className="mt-3 inline-block text-xs font-semibold text-accent hover:underline"
          >
            DeepSeek settings
          </Link>
        </section>
      </aside>
    </div>
  );
}
