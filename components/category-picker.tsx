"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CategoryPicker({
  slug,
  currentCategoryId,
  categories,
}: {
  slug: string;
  currentCategoryId: number;
  categories: { id: number; name: string }[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(currentCategoryId);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch(
        `/api/topics/${encodeURIComponent(slug)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ categoryId: selected }),
        },
      );
      const payload = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;

      if (!response.ok) {
        setError(payload?.error?.message ?? "The category could not be saved.");
        return;
      }

      setMessage("Category updated.");
      router.refresh();
    } catch {
      setError("The category could not be saved.");
    } finally {
      setPending(false);
    }
  }

  const unchanged = selected === currentCategoryId;

  return (
    <form onSubmit={save} className="min-w-0">
      <label
        htmlFor="topic-category"
        className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted"
      >
        Topic category
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select
          id="topic-category"
          value={selected}
          onChange={(event) => {
            setSelected(Number(event.target.value));
            setMessage(null);
            setError(null);
          }}
          disabled={pending}
          className="min-h-10 rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-ink disabled:opacity-60"
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending || unchanged}
          className="inline-flex min-h-10 items-center rounded-full bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-45"
        >
          {pending ? "Saving..." : "Save category"}
        </button>
      </div>
      <div aria-live="polite" className="mt-2 min-h-5 text-xs">
        {message ? <span className="text-accent">{message}</span> : null}
        {error ? <span className="text-rose-700">{error}</span> : null}
      </div>
    </form>
  );
}
