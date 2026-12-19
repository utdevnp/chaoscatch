"use client";

import { useRef, useState, type FormEvent } from "react";
import { formatDate } from "@/lib/format";
import type { DeepSeekSettingsStatus } from "@/lib/meetings/settings";

type SettingsResponse = {
  settings?: DeepSeekSettingsStatus;
  error?: {
    message?: string;
    fields?: Record<string, string[]>;
  };
};

const inputStyles =
  "mt-2 block w-full rounded-xl border border-line bg-surface py-3 pl-3.5 pr-20 text-[15px] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] transition-colors placeholder:text-muted/55 focus:border-accent/60 focus:bg-white focus:outline-none focus:ring-4 focus:ring-accent/10 disabled:cursor-wait disabled:opacity-60";

function StatusSummary({ status }: { status: DeepSeekSettingsStatus }) {
  const presentation =
    status.source === "saved"
      ? {
          dot: "bg-accent",
          label: "Saved key active",
          detail:
            "New extractions use the key saved on this machine before checking the environment.",
        }
      : status.source === "environment"
        ? {
            dot: "bg-sky-600",
            label: "Using the server environment",
            detail:
              "DEEPSEEK_API_KEY is set for this process. Saving a key here will take precedence.",
          }
        : {
            dot: "bg-amber-600",
            label: "No key configured",
            detail:
              "Extraction is disabled until a key is saved here or provided through DEEPSEEK_API_KEY.",
          };

  return (
    <div className="rounded-xl border border-line bg-white/50 p-4">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-1.5 size-2 shrink-0 rounded-full ${presentation.dot}`}
        />
        <div>
          <p className="text-sm font-semibold text-ink">
            {presentation.label}
          </p>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted">
            {presentation.detail}
          </p>
          {status.source === "saved" && status.savedAt ? (
            <p className="mt-2 text-xs text-muted">
              Saved {formatDate(new Date(status.savedAt))}
              {status.environmentConfigured
                ? " · environment fallback available"
                : ""}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function DeepSeekKeyForm({
  initialStatus,
}: {
  initialStatus: DeepSeekSettingsStatus;
}) {
  const pendingRef = useRef(false);
  const [status, setStatus] = useState(initialStatus);
  const [apiKey, setApiKey] = useState("");
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState<"save" | "remove" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pendingRef.current) {
      return;
    }

    const key = apiKey.trim();

    if (!key) {
      setFieldError("Enter a DeepSeek API key first.");
      return;
    }

    pendingRef.current = true;
    setPending("save");
    setNotice(null);
    setErrorMessage(null);
    setFieldError(null);

    try {
      const response = await fetch("/api/settings/deepseek", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ apiKey: key }),
      });
      const data = (await response.json().catch(() => null)) as
        | SettingsResponse
        | null;

      if (!response.ok || !data?.settings) {
        setFieldError(data?.error?.fields?.apiKey?.[0] ?? null);
        setErrorMessage(
          data?.error?.message ??
            "The API key could not be saved. Try again.",
        );
        return;
      }

      setStatus(data.settings);
      setApiKey("");
      setVisible(false);
      setNotice("API key saved. New extractions will use it.");
    } catch {
      setErrorMessage(
        "Could not reach the server. Check your connection and try again.",
      );
    } finally {
      pendingRef.current = false;
      setPending(null);
    }
  }

  async function remove() {
    if (pendingRef.current) {
      return;
    }

    pendingRef.current = true;
    setPending("remove");
    setNotice(null);
    setErrorMessage(null);
    setFieldError(null);

    try {
      const response = await fetch("/api/settings/deepseek", {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as
        | SettingsResponse
        | null;

      if (!response.ok || !data?.settings) {
        setErrorMessage(
          data?.error?.message ??
            "The saved API key could not be removed. Try again.",
        );
        return;
      }

      setStatus(data.settings);
      setNotice(
        data.settings.source === "environment"
          ? "Saved key removed. Extractions now use the server environment key."
          : "Saved key removed.",
      );
    } catch {
      setErrorMessage(
        "Could not reach the server. Check your connection and try again.",
      );
    } finally {
      pendingRef.current = false;
      setPending(null);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(23,35,29,0.03)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.025em] text-ink">
            DeepSeek connection
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            The server uses this key for transcript extraction.
          </p>
        </div>
      </div>

      <div className="mt-5">
        <StatusSummary status={status} />
      </div>

      {notice ? (
        <p
          role="status"
          className="mt-5 rounded-xl border border-accent/15 bg-accent-soft px-4 py-3 text-sm leading-6 text-accent"
        >
          {notice}
        </p>
      ) : null}

      {errorMessage ? (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-900"
        >
          {errorMessage}
        </p>
      ) : null}

      <form onSubmit={save} aria-busy={pending === "save"} className="mt-7">
        <label
          htmlFor="deepseek-api-key"
          className="text-sm font-semibold text-ink"
        >
          DeepSeek API key
        </label>
        <div className="relative">
          <input
            id="deepseek-api-key"
            name="deepseek-api-key"
            type={visible ? "text" : "password"}
            value={apiKey}
            onChange={(event) => {
              setApiKey(event.target.value);
              if (fieldError) {
                setFieldError(null);
              }
            }}
            placeholder={
              status.source === "saved"
                ? "Enter a new key to replace the saved key"
                : "Paste your DeepSeek API key"
            }
            minLength={8}
            maxLength={512}
            required
            spellCheck={false}
            autoComplete="off"
            aria-invalid={Boolean(fieldError)}
            aria-describedby={
              fieldError ? "deepseek-key-error deepseek-key-help" : "deepseek-key-help"
            }
            disabled={pending !== null}
            className={inputStyles}
          />
          <button
            type="button"
            onClick={() => setVisible((current) => !current)}
            disabled={pending !== null}
            aria-label={visible ? "Hide API key" : "Show API key"}
            aria-pressed={visible}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-white hover:text-ink disabled:cursor-wait disabled:opacity-50"
          >
            {visible ? "Hide" : "Show"}
          </button>
        </div>
        {fieldError ? (
          <p
            id="deepseek-key-error"
            className="mt-1.5 text-sm font-medium text-rose-700"
          >
            {fieldError}
          </p>
        ) : null}
        <p id="deepseek-key-help" className="mt-2 text-xs leading-5 text-muted">
          The key is sent to this app&apos;s server, stored locally, and never
          returned to the browser after saving. Replacing it takes effect on
          the next extraction.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending !== null || apiKey.trim().length === 0}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-accent disabled:cursor-not-allowed disabled:bg-ink/50"
          >
            {pending === "save" ? "Saving…" : "Save key"}
          </button>
          {status.source === "saved" ? (
            <button
              type="button"
              onClick={remove}
              disabled={pending !== null}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-line px-5 text-sm font-semibold text-ink transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-900 disabled:cursor-wait disabled:opacity-60"
            >
              {pending === "remove" ? "Removing…" : "Remove saved key"}
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
