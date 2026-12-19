import type { Citation } from "@/lib/meetings/contracts";
import { citationSourceLabel } from "@/lib/format";

export function CitationList({ citations }: { citations: Citation[] }) {
  if (citations.length === 0) {
    return null;
  }

  return (
    <details className="group mt-3">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md text-xs font-semibold text-muted transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="inline-block size-1.5 rounded-full bg-line transition-transform group-open:rotate-45"
        />
        {citations.length === 1
          ? "1 citation"
          : `${citations.length} citations`}
        <span aria-hidden="true" className="ml-0.5">
          +
        </span>
      </summary>
      <ul className="mt-2.5 space-y-2 border-l-2 border-line pl-3.5">
        {citations.map((citation, index) => (
          <li key={`${citation.source}-${index}`} className="text-sm">
            <blockquote className="text-pretty leading-6 text-ink">
              &ldquo;{citation.quote}&rdquo;
            </blockquote>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
              <span>{citationSourceLabel(citation.source)}</span>
              {citation.speaker ? (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="normal-case tracking-normal text-ink/70">
                    {citation.speaker}
                  </span>
                </>
              ) : null}
              {citation.timestamp ? (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{citation.timestamp}</span>
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
