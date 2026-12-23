import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/75 bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-3 rounded-lg"
          aria-label="Cahos Catch home"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-ink text-white shadow-[0_1px_0_rgba(255,255,255,0.15)_inset] transition-colors group-hover:bg-accent">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-[19px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <path d="M5 7h14M5 12h9M5 17h12" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold tracking-[-0.02em] text-ink">
              Cahos Catch
            </span>
            <span className="hidden text-[11px] uppercase tracking-[0.16em] text-muted min-[420px]:block">
              Meeting intelligence
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="flex items-center gap-1 text-sm sm:gap-2"
        >
          <Link
            href="/meetings"
            className="hidden rounded-full px-3 py-2 font-medium text-muted transition-colors hover:bg-white/70 hover:text-ink sm:inline-flex"
          >
            Meetings
          </Link>
          <Link
            href="/topics"
            className="hidden rounded-full px-3 py-2 font-medium text-muted transition-colors hover:bg-white/70 hover:text-ink sm:inline-flex"
          >
            Topics
          </Link>
          <Link
            href="/threads"
            className="hidden rounded-full px-3 py-2 font-medium text-muted transition-colors hover:bg-white/70 hover:text-ink lg:inline-flex"
          >
            Conversations
          </Link>
          <Link
            href="/knowledge"
            className="hidden rounded-full px-3 py-2 font-medium text-muted transition-colors hover:bg-white/70 hover:text-ink lg:inline-flex"
          >
            Knowledge
          </Link>
          <Link
            href="/contradictions"
            className="hidden rounded-full px-3 py-2 font-medium text-muted transition-colors hover:bg-white/70 hover:text-ink lg:inline-flex"
          >
            Contradictions
          </Link>
          <Link
            href="/settings"
            className="rounded-full px-2.5 py-2 font-medium text-muted transition-colors hover:bg-white/70 hover:text-ink sm:px-3"
          >
            Settings
          </Link>
          <Link
            href="/meetings/new"
            className="ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-accent"
          >
            <span aria-hidden="true" className="text-base leading-none">
              +
            </span>
            <span className="hidden sm:inline">New meeting</span>
            <span className="sm:hidden">New</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
