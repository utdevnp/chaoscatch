function Bone({ className }: { className: string }) {
  return <span className={`block animate-pulse rounded-full bg-line/80 ${className}`} />;
}

export function MeetingListSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-3">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
        >
          <div className="flex items-center gap-3">
            <Bone className="h-3 w-20" />
            <Bone className="h-4 w-16" />
          </div>
          <Bone className="mt-4 h-6 w-2/3 max-w-md" />
          <Bone className="mt-3 h-3 w-44" />
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-6 sm:py-14">
      <Bone className="h-3 w-28" />
      <Bone className="mt-6 h-10 w-3/4 max-w-2xl" />
      <Bone className="mt-4 h-4 w-52" />
      <div className="mt-10 space-y-5">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <Bone className="h-3 w-24" />
          <Bone className="mt-4 h-7 w-1/2 max-w-sm" />
          <Bone className="mt-4 h-4 w-full" />
          <Bone className="mt-2 h-4 w-3/4" />
        </div>
        <div className="rounded-2xl border border-line bg-surface p-6">
          <Bone className="h-3 w-24" />
          <Bone className="mt-4 h-7 w-1/3 max-w-xs" />
          <Bone className="mt-4 h-4 w-full" />
          <Bone className="mt-2 h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div aria-hidden="true">
      <span className="mt-7 block h-10 w-[760px] max-w-full animate-pulse rounded-full bg-line/70" />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Bone className="h-4 w-64" />
        <Bone className="h-3 w-40" />
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="rounded-2xl border border-line bg-surface p-5"
          >
            <div className="flex items-center gap-2">
              <Bone className="h-5 w-16" />
              <Bone className="h-5 w-24" />
            </div>
            <Bone className="mt-4 h-4 w-full" />
            <Bone className="mt-2 h-4 w-2/3" />
            <div className="mt-5 grid grid-cols-2 gap-4">
              <Bone className="h-8 w-full" />
              <Bone className="h-8 w-full" />
              <Bone className="h-8 w-2/3" />
              <Bone className="h-8 w-3/4" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
