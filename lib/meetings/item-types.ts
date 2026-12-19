export const ITEM_TYPES = [
  "question",
  "plan",
  "decision",
  "action",
] as const;

export type ItemType = (typeof ITEM_TYPES)[number];

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  question: "Question",
  plan: "Plan",
  decision: "Decision",
  action: "Action",
};

export const ITEM_TYPE_BADGES: Record<ItemType, string> = {
  question: "bg-violet-50 text-violet-800 ring-violet-700/10",
  plan: "bg-amber-50 text-amber-900 ring-amber-700/10",
  decision: "bg-sky-50 text-sky-800 ring-sky-700/10",
  action: "bg-accent-soft text-accent ring-accent/10",
};

export function isItemType(value: string): value is ItemType {
  return (ITEM_TYPES as readonly string[]).includes(value);
}
