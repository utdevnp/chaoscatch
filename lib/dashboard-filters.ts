import type { ItemType } from "@/lib/meetings/item-types";

export function buildDashboardHref({
  show,
  type,
  name,
  date,
}: {
  show?: string | null;
  type?: ItemType | null;
  name?: string | null;
  date?: string | null;
}): string {
  const params = new URLSearchParams();

  if (show && show !== "all") {
    params.set("show", show);
  }

  if (type) {
    params.set("type", type);
  }

  if (name) {
    params.set("name", name);
  }

  if (date) {
    params.set("date", date);
  }

  const query = params.toString();
  return query ? `/?${query}` : "/";
}
