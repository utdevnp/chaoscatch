import type { CategoryTone } from "./constants";

export type CategoryView = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  position: number;
  isFallback: boolean;
  tone: CategoryTone;
};

export type CategoryWithUsage = CategoryView & {
  topicCount: number;
};
