"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type FieldErrors = Record<string, string[]>;

type CreateResponse = {
  meeting?: { id?: number };
  meetingId?: number;
  error?: {
    code?: string;
    message?: string;
    fields?: FieldErrors;
  };
};

const inputStyles =
  "mt-2 block w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] transition-colors placeholder:text-muted/55 focus:border-accent/60 focus:bg-white focus:outline-none focus:ring-4 focus:ring-accent/10 disabled:cursor-wait disabled:opacity-60";

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) {
    return null;
  }

  return (
    <p className="mt-1.5 text-sm font-medium text-rose-700">{messages[0]}</p>
  );
}

export function MeetingForm() {
  const router = useRouter();
  const submittingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    setErrorCode(null);
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const payload = {
      title: String(formData.get("title") ?? ""),
      meetingDate: String(formData.get("meetingDate") ?? ""),
      transcript: String(formData.get("transcript") ?? ""),
      tldrActions: String(formData.get("tldrActions") ?? ""),
    };

    try {
      const response = await fetch("/api/meetings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as
        | CreateResponse
        | null;

      if (response.ok && data?.meeting?.id) {
        router.push(`/meetings/${data.meeting.id}`);
        return;
      }

      if (data?.meetingId) {
        router.push(`/meetings/${data.meetingId}`);
        return;
      }

      setFieldErrors(data?.error?.fields ?? {});
      setErrorCode(data?.error?.code ?? null);
      setErrorMessage(
        data?.error?.message ??
          "The meeting could not be submitted. Check the details and try again.",
      );
    } catch {
      setErrorMessage(
        "Could not reach the server. Your text is still here; check your connection and try again.",
      );
      setErrorCode(null);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-busy={isSubmitting}
      className="space-y-7"
    >
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-900"
        >
          <span className="block">{errorMessage}</span>
          {errorCode === "CONFIGURATION_ERROR" ? (
            <Link
              href="/settings"
              className="mt-2 inline-flex items-center gap-1.5 font-semibold text-rose-900 underline decoration-rose-900/30 underline-offset-4 hover:decoration-rose-900"
            >
              Open Settings
              <span aria-hidden="true">&rarr;</span>
            </Link>
          ) : null}
        </div>
      ) : null}

      <fieldset disabled={isSubmitting} className="contents">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="title"
              className="text-sm font-semibold text-ink"
            >
              Meeting title{" "}
              <span className="font-normal text-muted">optional</span>
            </label>
            <input
              id="title"
              name="title"
              type="text"
              maxLength={120}
              placeholder="e.g. Weekly product review"
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? "title-error" : undefined}
              className={inputStyles}
              autoComplete="off"
            />
            <div id="title-error">
              <FieldError messages={fieldErrors.title} />
            </div>
          </div>
          <div>
            <label
              htmlFor="meetingDate"
              className="text-sm font-semibold text-ink"
            >
              Meeting date{" "}
              <span className="font-normal text-muted">optional</span>
            </label>
            <input
              id="meetingDate"
              name="meetingDate"
              type="date"
              aria-invalid={Boolean(fieldErrors.meetingDate)}
              aria-describedby={
                fieldErrors.meetingDate ? "meeting-date-error" : undefined
              }
              className={inputStyles}
            />
            <div id="meeting-date-error">
              <FieldError messages={fieldErrors.meetingDate} />
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-4">
            <label
              htmlFor="transcript"
              className="text-sm font-semibold text-ink"
            >
              Transcript
            </label>
            <span className="text-xs text-muted">
              Up to 100,000 characters
            </span>
          </div>
          <textarea
            id="transcript"
            name="transcript"
            required
            rows={14}
            maxLength={100_000}
            placeholder="Paste the meeting transcript here. Include speaker labels and timestamps if you have them."
            aria-invalid={Boolean(fieldErrors.transcript)}
            aria-describedby={
              fieldErrors.transcript ? "transcript-error" : undefined
            }
            className={`${inputStyles} min-h-64 resize-y font-sans leading-7`}
          />
          <div id="transcript-error">
            <FieldError messages={fieldErrors.transcript} />
          </div>
        </div>

        <div>
          <label
            htmlFor="tldrActions"
            className="text-sm font-semibold text-ink"
          >
            TL;DR action items{" "}
            <span className="font-normal text-muted">optional</span>
          </label>
          <p className="mt-1 text-sm leading-6 text-muted">
            Paste the short action list you already have. One item per line
            works well. If none were captured, leave this blank and actions
            will still be found in the transcript.
          </p>
          <textarea
            id="tldrActions"
            name="tldrActions"
            rows={6}
            maxLength={20_000}
            placeholder={"- Priya to send the revised proposal by Friday\n- Sam to book the vendor call"}
            aria-invalid={Boolean(fieldErrors.tldrActions)}
            aria-describedby={
              fieldErrors.tldrActions ? "tldr-error" : undefined
            }
            className={`${inputStyles} resize-y leading-6`}
          />
          <div id="tldr-error">
            <FieldError messages={fieldErrors.tldrActions} />
          </div>
        </div>
      </fieldset>

      <div className="flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-xs leading-5 text-muted">
          Your transcript is sent to DeepSeek for extraction. Source text and
          results stay in this app&apos;s local database.
        </p>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2.5 rounded-full bg-ink px-6 text-sm font-semibold text-white transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:bg-ink/70"
        >
          {isSubmitting ? (
            <>
              <span
                aria-hidden="true"
                className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
              />
              Extracting meeting&hellip;
            </>
          ) : (
            <>
              Extract meeting intelligence
              <span aria-hidden="true">&rarr;</span>
            </>
          )}
        </button>
      </div>

      {isSubmitting ? (
        <p className="text-right text-xs text-muted" role="status">
          DeepSeek is reading the transcript. This can take up to a minute.
        </p>
      ) : null}
    </form>
  );
}
