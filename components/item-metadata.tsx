import { initialsFor } from "@/lib/format";

export type ItemMetadataValue = {
  saidBy: string | null;
  owner: string | null;
  dueDate: string | null;
  involvedPeople: string[];
};

const avatarTones = [
  "bg-[#e7efe9] text-[#1d5c43]",
  "bg-[#f2eade] text-[#82611f]",
  "bg-[#eef0f8] text-[#53628b]",
  "bg-[#f6e8e1] text-[#9a4d2d]",
];

function Person({
  name,
  index = 0,
}: {
  name: string;
  index?: number;
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span
        aria-hidden="true"
        className={`flex size-[18px] shrink-0 items-center justify-center rounded-full text-[7px] font-bold tracking-[0.02em] ${avatarTones[index % avatarTones.length]}`}
      >
        {initialsFor(name)}
      </span>
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
}

function NotStated() {
  return <span className="font-normal italic text-muted/70">Not stated</span>;
}

function MetaField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted/85">
        {label}
      </dt>
      <dd className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium leading-5 text-ink/85">
        {children}
      </dd>
    </div>
  );
}

export function ItemMetadata({
  item,
  className = "",
}: {
  item: ItemMetadataValue;
  className?: string;
}) {
  return (
    <dl
      className={`grid grid-cols-2 gap-x-5 gap-y-3 border-t border-line/75 pt-3 ${className}`}
    >
      <MetaField label="Said by">
        {item.saidBy ? <Person name={item.saidBy} /> : <NotStated />}
      </MetaField>
      <MetaField label="Responsible">
        {item.owner ? <Person name={item.owner} index={1} /> : <NotStated />}
      </MetaField>
      <MetaField label="Due">
        {item.dueDate ? item.dueDate : <NotStated />}
      </MetaField>
      <MetaField label="Involved">
        {item.involvedPeople.length > 0 ? (
          <>
            <span
              aria-hidden="true"
              className="inline-flex shrink-0 -space-x-1"
            >
              {item.involvedPeople.slice(0, 3).map((person, index) => (
                <span
                  key={`${person}-${index}`}
                  className={`flex size-[18px] items-center justify-center rounded-full border-[1.5px] border-surface text-[7px] font-bold ${avatarTones[index % avatarTones.length]}`}
                >
                  {initialsFor(person)}
                </span>
              ))}
            </span>
            <span className="min-w-0 break-words">
              {item.involvedPeople.join(", ")}
            </span>
          </>
        ) : (
          <NotStated />
        )}
      </MetaField>
    </dl>
  );
}
