import { and, asc, count, eq } from "drizzle-orm";
import { listCategories } from "../categories/read";
import {
  ACTION_ITEMS_FILTER,
  URGES_FILTER,
  type CategoryTone,
} from "../categories/constants";
import type { CategoryView } from "../categories/types";
import type { AppDatabase } from "../db/client";
import {
  actionItems,
  decisions,
  meetingTopics,
  meetings,
  plans,
  questions,
  threads,
  topics,
  type ActionSource,
  type MeetingStatus,
} from "../db/schema";
import type { Citation } from "./contracts";
import {
  ITEM_TYPE_LABELS,
  isItemType,
  type ItemType,
} from "./item-types";

export type ItemBaseView = {
  id: number;
  text: string;
  saidBy: string | null;
  owner: string | null;
  dueDate: string | null;
  involvedPeople: string[];
  isUrgent: boolean;
  citations: Citation[];
};

export type QuestionView = ItemBaseView;

export type PlanView = ItemBaseView;

export type DecisionView = ItemBaseView & {
  rationale: string | null;
};

export type ActionItemView = ItemBaseView & {
  source: ActionSource;
};

export type ItemGroups = {
  questions: QuestionView[];
  plans: PlanView[];
  decisions: DecisionView[];
  actionItems: ActionItemView[];
};

export type MeetingTopicView = ItemGroups & {
  id: number;
  slug: string;
  name: string;
  threadId: number;
  threadTitle: string;
  summary: string;
  category: CategoryView;
};

export type MeetingDetailView = {
  id: number;
  title: string | null;
  meetingDate: string | null;
  status: MeetingStatus;
  errorMessage: string | null;
  transcript: string;
  tldrActions: string;
  createdAt: Date;
  updatedAt: Date;
  topics: MeetingTopicView[];
  otherItems: ItemGroups;
  fallbackCategory: CategoryView;
};

export type MeetingSummaryView = {
  id: number;
  title: string | null;
  meetingDate: string | null;
  status: MeetingStatus;
  createdAt: Date;
  updatedAt: Date;
  effectiveDate: Date;
  topicCount: number;
  actionItemCount: number;
};

export type TopicIndexEntry = {
  slug: string;
  name: string;
  category: CategoryView;
  meetingCount: number;
  lastDiscussedAt: Date;
};

export type TopicHistoryMeeting = ItemGroups & {
  meetingId: number;
  title: string | null;
  meetingDate: string | null;
  createdAt: Date;
  effectiveDate: Date;
  summary: string;
};

export type TopicHistoryView = {
  threadId: number;
  threadTitle: string;
  slug: string;
  name: string;
  category: CategoryView;
  meetings: TopicHistoryMeeting[];
};

export type DashboardItemType = ItemType;

export type DashboardItemView = ItemBaseView & {
  type: DashboardItemType;
  source: ActionSource | null;
  rationale: string | null;
  meetingId: number;
  meetingTitle: string | null;
  meetingDate: string | null;
  createdAt: Date;
  effectiveDate: Date;
  topicId: number | null;
  topicSlug: string | null;
  topicName: string | null;
  threadId: number | null;
  threadTitle: string | null;
  category: CategoryView;
};

export type DashboardSwitchKind = "all" | "category" | "urges";

export type DashboardSwitchEntry = {
  key: string;
  label: string;
  count: number;
  kind: DashboardSwitchKind;
  tone: CategoryTone | null;
  active: boolean;
};

export type DashboardActiveFilter = {
  key: string;
  kind: DashboardSwitchKind;
  label: string;
  description: string;
  category: CategoryView | null;
};

export type DashboardTypeFilterEntry = {
  type: DashboardItemType | null;
  label: string;
  count: number;
  active: boolean;
};

export type DashboardDateFilterEntry = {
  key: string | null;
  label: string;
  active: boolean;
};

export type DashboardView = {
  items: DashboardItemView[];
  switchEntries: DashboardSwitchEntry[];
  typeFilters: DashboardTypeFilterEntry[];
  dateFilters: DashboardDateFilterEntry[];
  nameOptions: string[];
  activeName: string | null;
  activeType: DashboardItemType | null;
  activeDate: string | null;
  scopeKey: string;
  activeFilter: DashboardActiveFilter;
  totalItemCount: number;
  meetingCount: number;
};

export type DashboardFilterInput = {
  show?: string | null;
  type?: string | null;
  name?: string | null;
  date?: string | null;
};

type ItemMetadataRow = {
  id: number;
  text: string;
  saidBy: string | null;
  owner: string | null;
  dueDate: string | null;
  involvedPeople: string[];
  isUrgent: boolean;
  citations: Citation[];
};

export function effectiveDateFor(
  meetingDate: string | null,
  createdAt: Date,
): Date {
  if (meetingDate && /^\d{4}-\d{2}-\d{2}$/.test(meetingDate)) {
    const date = new Date(`${meetingDate}T00:00:00.000Z`);

    if (!Number.isNaN(date.getTime())) {
      return date;
    }
  }

  return createdAt;
}

function emptyGroups(): ItemGroups {
  return {
    questions: [],
    plans: [],
    decisions: [],
    actionItems: [],
  };
}

function toItemBase(row: ItemMetadataRow): ItemBaseView {
  return {
    id: row.id,
    text: row.text,
    saidBy: row.saidBy,
    owner: row.owner,
    dueDate: row.dueDate,
    involvedPeople: row.involvedPeople,
    isUrgent: row.isUrgent,
    citations: row.citations,
  };
}

function fallbackCategoryFrom(categories: CategoryView[]): CategoryView {
  const fallback = categories.find((category) => category.isFallback);

  if (!fallback) {
    throw new Error("The Uncategorized fallback category is missing.");
  }

  return fallback;
}

function categoryMap(categories: CategoryView[]): Map<number, CategoryView> {
  return new Map(categories.map((category) => [category.id, category]));
}

export function listMeetings(db: AppDatabase): MeetingSummaryView[] {
  const meetingsRows = db
    .select({
      id: meetings.id,
      title: meetings.title,
      meetingDate: meetings.meetingDate,
      status: meetings.status,
      createdAt: meetings.createdAt,
      updatedAt: meetings.updatedAt,
    })
    .from(meetings)
    .all();
  const topicCounts = new Map(
    db
      .select({
        meetingId: meetingTopics.meetingId,
        count: count(),
      })
      .from(meetingTopics)
      .groupBy(meetingTopics.meetingId)
      .all()
      .map((row) => [row.meetingId, Number(row.count)]),
  );
  const actionCounts = new Map(
    db
      .select({
        meetingId: actionItems.meetingId,
        count: count(),
      })
      .from(actionItems)
      .groupBy(actionItems.meetingId)
      .all()
      .map((row) => [row.meetingId, Number(row.count)]),
  );

  return meetingsRows
    .map((meeting) => ({
      id: meeting.id,
      title: meeting.title,
      meetingDate: meeting.meetingDate,
      status: meeting.status,
      createdAt: meeting.createdAt,
      updatedAt: meeting.updatedAt,
      effectiveDate: effectiveDateFor(
        meeting.meetingDate,
        meeting.createdAt,
      ),
      topicCount: topicCounts.get(meeting.id) ?? 0,
      actionItemCount: actionCounts.get(meeting.id) ?? 0,
    }))
    .sort(compareMeetingsNewestFirst);
}

function compareMeetingsNewestFirst(
  left: MeetingSummaryView,
  right: MeetingSummaryView,
): number {
  return (
    right.effectiveDate.getTime() - left.effectiveDate.getTime() ||
    right.createdAt.getTime() - left.createdAt.getTime() ||
    right.id - left.id
  );
}

export function getMeetingDetail(
  db: AppDatabase,
  meetingId: number,
): MeetingDetailView | null {
  const meeting = db
    .select()
    .from(meetings)
    .where(eq(meetings.id, meetingId))
    .get();

  if (!meeting) {
    return null;
  }

  const categories = listCategories(db);
  const categoriesById = categoryMap(categories);
  const fallbackCategory = fallbackCategoryFrom(categories);
  const topicRows = db
    .select({
      id: topics.id,
      slug: topics.slug,
      name: topics.name,
      threadId: topics.threadId,
      threadTitle: threads.title,
      categoryId: topics.categoryId,
      summary: meetingTopics.summary,
      position: meetingTopics.position,
    })
    .from(meetingTopics)
    .innerJoin(topics, eq(meetingTopics.topicId, topics.id))
    .innerJoin(threads, eq(topics.threadId, threads.id))
    .where(eq(meetingTopics.meetingId, meetingId))
    .all()
    .sort((left, right) => {
      const leftCategory =
        categoriesById.get(left.categoryId) ?? fallbackCategory;
      const rightCategory =
        categoriesById.get(right.categoryId) ?? fallbackCategory;

      return (
        leftCategory.position - rightCategory.position ||
        left.position - right.position ||
        left.id - right.id
      );
    });
  const topicViewsById = new Map<number, MeetingTopicView>();

  for (const row of topicRows) {
    topicViewsById.set(row.id, {
      id: row.id,
      slug: row.slug,
      name: row.name,
      threadId: row.threadId,
      threadTitle: row.threadTitle,
      summary: row.summary,
      category: categoriesById.get(row.categoryId) ?? fallbackCategory,
      ...emptyGroups(),
    });
  }

  const otherItems = emptyGroups();
  const groupFor = (topicId: number | null): ItemGroups => {
    if (topicId === null) {
      return otherItems;
    }

    return topicViewsById.get(topicId) ?? otherItems;
  };

  const questionRows = db
    .select()
    .from(questions)
    .where(eq(questions.meetingId, meetingId))
    .orderBy(asc(questions.position), asc(questions.id))
    .all();
  for (const row of questionRows) {
    groupFor(row.topicId).questions.push(toItemBase(row));
  }

  const planRows = db
    .select()
    .from(plans)
    .where(eq(plans.meetingId, meetingId))
    .orderBy(asc(plans.position), asc(plans.id))
    .all();
  for (const row of planRows) {
    groupFor(row.topicId).plans.push(toItemBase(row));
  }

  const decisionRows = db
    .select()
    .from(decisions)
    .where(eq(decisions.meetingId, meetingId))
    .orderBy(asc(decisions.position), asc(decisions.id))
    .all();
  for (const row of decisionRows) {
    groupFor(row.topicId).decisions.push({
      ...toItemBase(row),
      rationale: row.rationale,
    });
  }

  const actionRows = db
    .select()
    .from(actionItems)
    .where(eq(actionItems.meetingId, meetingId))
    .orderBy(asc(actionItems.position), asc(actionItems.id))
    .all();
  for (const row of actionRows) {
    groupFor(row.topicId).actionItems.push({
      ...toItemBase(row),
      source: row.source,
    });
  }

  return {
    id: meeting.id,
    title: meeting.title,
    meetingDate: meeting.meetingDate,
    status: meeting.status,
    errorMessage: meeting.errorMessage,
    transcript: meeting.transcript,
    tldrActions: meeting.tldrActions,
    createdAt: meeting.createdAt,
    updatedAt: meeting.updatedAt,
    topics: [...topicViewsById.values()],
    otherItems,
    fallbackCategory,
  };
}

export function listTopics(db: AppDatabase): TopicIndexEntry[] {
  const categories = listCategories(db);
  const categoriesById = categoryMap(categories);
  const fallbackCategory = fallbackCategoryFrom(categories);
  const rows = db
    .select({
      slug: topics.slug,
      name: topics.name,
      categoryId: topics.categoryId,
      meetingId: meetings.id,
      meetingDate: meetings.meetingDate,
      createdAt: meetings.createdAt,
    })
    .from(meetingTopics)
    .innerJoin(topics, eq(meetingTopics.topicId, topics.id))
    .innerJoin(meetings, eq(meetingTopics.meetingId, meetings.id))
    .where(eq(meetings.status, "ready"))
    .all();
  const entries = new Map<string, TopicIndexEntry>();

  for (const row of rows) {
    const effectiveDate = effectiveDateFor(row.meetingDate, row.createdAt);
    const existing = entries.get(row.slug);

    if (!existing) {
      entries.set(row.slug, {
        slug: row.slug,
        name: row.name,
        category: categoriesById.get(row.categoryId) ?? fallbackCategory,
        meetingCount: 1,
        lastDiscussedAt: effectiveDate,
      });
      continue;
    }

    existing.meetingCount += 1;

    if (effectiveDate.getTime() > existing.lastDiscussedAt.getTime()) {
      existing.lastDiscussedAt = effectiveDate;
    }
  }

  return [...entries.values()].sort(
    (left, right) =>
      right.lastDiscussedAt.getTime() - left.lastDiscussedAt.getTime() ||
      left.name.localeCompare(right.name),
  );
}

export function getTopicHistory(
  db: AppDatabase,
  slug: string,
): TopicHistoryView | null {
  const topic = db.select().from(topics).where(eq(topics.slug, slug)).get();

  if (!topic) {
    return null;
  }

  const categories = listCategories(db);
  const category =
    categoryMap(categories).get(topic.categoryId) ??
    fallbackCategoryFrom(categories);
  const threadTitle =
    db
      .select({ title: threads.title })
      .from(threads)
      .where(eq(threads.id, topic.threadId))
      .get()?.title ?? topic.name;
  const meetingRows = db
    .select({
      meetingId: meetings.id,
      title: meetings.title,
      meetingDate: meetings.meetingDate,
      createdAt: meetings.createdAt,
      summary: meetingTopics.summary,
    })
    .from(meetingTopics)
    .innerJoin(meetings, eq(meetingTopics.meetingId, meetings.id))
    .where(
      and(eq(meetingTopics.topicId, topic.id), eq(meetings.status, "ready")),
    )
    .all();
  const histories = new Map<number, TopicHistoryMeeting>();

  for (const row of meetingRows) {
    histories.set(row.meetingId, {
      meetingId: row.meetingId,
      title: row.title,
      meetingDate: row.meetingDate,
      createdAt: row.createdAt,
      effectiveDate: effectiveDateFor(row.meetingDate, row.createdAt),
      summary: row.summary,
      ...emptyGroups(),
    });
  }

  if (histories.size === 0) {
    return {
      threadId: topic.threadId,
      threadTitle,
      slug: topic.slug,
      name: topic.name,
      category,
      meetings: [],
    };
  }

  const questionRows = db
    .select()
    .from(questions)
    .where(eq(questions.topicId, topic.id))
    .orderBy(asc(questions.position), asc(questions.id))
    .all();
  for (const row of questionRows) {
    const history = histories.get(row.meetingId);
    if (history) {
      history.questions.push(toItemBase(row));
    }
  }

  const planRows = db
    .select()
    .from(plans)
    .where(eq(plans.topicId, topic.id))
    .orderBy(asc(plans.position), asc(plans.id))
    .all();
  for (const row of planRows) {
    const history = histories.get(row.meetingId);
    if (history) {
      history.plans.push(toItemBase(row));
    }
  }

  const decisionRows = db
    .select()
    .from(decisions)
    .where(eq(decisions.topicId, topic.id))
    .orderBy(asc(decisions.position), asc(decisions.id))
    .all();
  for (const row of decisionRows) {
    const history = histories.get(row.meetingId);
    if (history) {
      history.decisions.push({
        ...toItemBase(row),
        rationale: row.rationale,
      });
    }
  }

  const actionRows = db
    .select()
    .from(actionItems)
    .where(eq(actionItems.topicId, topic.id))
    .orderBy(asc(actionItems.position), asc(actionItems.id))
    .all();
  for (const row of actionRows) {
    const history = histories.get(row.meetingId);
    if (history) {
      history.actionItems.push({
        ...toItemBase(row),
        source: row.source,
      });
    }
  }

  return {
    threadId: topic.threadId,
    threadTitle,
    slug: topic.slug,
    name: topic.name,
    category,
    meetings: [...histories.values()].sort(
      (left, right) =>
        left.effectiveDate.getTime() - right.effectiveDate.getTime() ||
        left.meetingId - right.meetingId,
    ),
  };
}

const TYPE_ORDER: Record<DashboardItemType, number> = {
  action: 0,
  decision: 1,
  plan: 2,
  question: 3,
};

type SortableDashboardItem = {
  item: DashboardItemView;
  meetingTime: number;
  categoryPosition: number;
  topicPosition: number;
  typeOrder: number;
  itemPosition: number;
};

function compareDashboardItems(
  left: SortableDashboardItem,
  right: SortableDashboardItem,
): number {
  return (
    right.meetingTime - left.meetingTime ||
    left.categoryPosition - right.categoryPosition ||
    left.topicPosition - right.topicPosition ||
    left.typeOrder - right.typeOrder ||
    left.itemPosition - right.itemPosition ||
    left.item.id - right.item.id
  );
}

function normalizePersonName(name: string): string {
  return name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

function collectDashboardPeople(
  items: DashboardItemView[],
): Map<string, string> {
  const people = new Map<string, string>();

  for (const item of items) {
    const names = [item.saidBy, item.owner, ...item.involvedPeople];

    for (const name of names) {
      if (!name) {
        continue;
      }

      const displayName = name.trim();
      const key = normalizePersonName(displayName);

      if (displayName && key && !people.has(key)) {
        people.set(key, displayName);
      }
    }
  }

  return people;
}

function itemInvolvesPerson(
  item: DashboardItemView,
  normalizedName: string,
): boolean {
  return [item.saidBy, item.owner, ...item.involvedPeople].some(
    (name) =>
      name !== null && normalizePersonName(name) === normalizedName,
  );
}

const DASHBOARD_DATE_FILTERS = [
  { key: "today", label: "Today", daysAgo: 0 },
  { key: "yesterday", label: "Yesterday", daysAgo: 1 },
  { key: "2d", label: "2 days ago", daysAgo: 2 },
  { key: "3d", label: "3 days ago", daysAgo: 3 },
  { key: "4d", label: "4 days ago", daysAgo: 4 },
  { key: "5d", label: "5 days ago", daysAgo: 5 },
] as const;

function utcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function shiftUtcDateKey(baseDateKey: string, daysAgo: number): string {
  const date = new Date(`${baseDateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return utcDateKey(date);
}

function isIsoDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && utcDateKey(date) === value;
}

/**
 * Loads every extracted item from ready meetings with all of its context. The
 * dataset is intentionally unbounded in this local app; the Dashboard shows
 * all items and filters in memory for its category switch.
 */
function loadDashboardItems(db: AppDatabase): DashboardItemView[] {
  const categories = listCategories(db);
  const categoriesById = categoryMap(categories);
  const fallbackCategory = fallbackCategoryFrom(categories);
  const readyMeetingRows = db
    .select({
      id: meetings.id,
      title: meetings.title,
      meetingDate: meetings.meetingDate,
      createdAt: meetings.createdAt,
    })
    .from(meetings)
    .where(eq(meetings.status, "ready"))
    .all();
  const readyMeetings = new Map(
    readyMeetingRows.map((meeting) => [
      meeting.id,
      {
        ...meeting,
        effectiveDate: effectiveDateFor(
          meeting.meetingDate,
          meeting.createdAt,
        ),
      },
    ]),
  );
  const topicRows = db
    .select({
      id: topics.id,
      slug: topics.slug,
      name: topics.name,
      threadId: topics.threadId,
      threadTitle: threads.title,
      categoryId: topics.categoryId,
    })
    .from(topics)
    .innerJoin(threads, eq(topics.threadId, threads.id))
    .all();
  const topicsById = new Map(topicRows.map((topic) => [topic.id, topic]));
  const meetingTopicPositions = new Map(
    db
      .select({
        meetingId: meetingTopics.meetingId,
        topicId: meetingTopics.topicId,
        position: meetingTopics.position,
      })
      .from(meetingTopics)
      .all()
      .map((row) => [`${row.meetingId}:${row.topicId}`, row.position]),
  );

  const sortable: SortableDashboardItem[] = [];

  const addItem = (
    row: ItemMetadataRow & {
      meetingId: number;
      topicId: number | null;
      position: number;
    },
    type: DashboardItemType,
    extra: { source?: ActionSource; rationale?: string | null } = {},
  ) => {
    const meeting = readyMeetings.get(row.meetingId);

    if (!meeting) {
      return;
    }

    const topic =
      row.topicId === null ? null : (topicsById.get(row.topicId) ?? null);
    const category = topic
      ? (categoriesById.get(topic.categoryId) ?? fallbackCategory)
      : fallbackCategory;
    const topicPosition =
      topic === null
        ? Number.MAX_SAFE_INTEGER
        : (meetingTopicPositions.get(`${meeting.id}:${topic.id}`) ??
          Number.MAX_SAFE_INTEGER);

    sortable.push({
      item: {
        ...toItemBase(row),
        type,
        source: extra.source ?? null,
        rationale: extra.rationale ?? null,
        meetingId: meeting.id,
        meetingTitle: meeting.title,
        meetingDate: meeting.meetingDate,
        createdAt: meeting.createdAt,
        effectiveDate: meeting.effectiveDate,
        topicId: topic?.id ?? null,
        topicSlug: topic?.slug ?? null,
        topicName: topic?.name ?? null,
        threadId: topic?.threadId ?? null,
        threadTitle: topic?.threadTitle ?? null,
        category,
      },
      meetingTime: meeting.effectiveDate.getTime(),
      categoryPosition: category.position,
      topicPosition,
      typeOrder: TYPE_ORDER[type],
      itemPosition: row.position,
    });
  };

  for (const row of db.select().from(questions).all()) {
    addItem(row, "question");
  }

  for (const row of db.select().from(plans).all()) {
    addItem(row, "plan");
  }

  for (const row of db.select().from(decisions).all()) {
    addItem(row, "decision", { rationale: row.rationale });
  }

  for (const row of db.select().from(actionItems).all()) {
    addItem(row, "action", { source: row.source });
  }

  return sortable.sort(compareDashboardItems).map(({ item }) => item);
}

const DASHBOARD_TYPE_FILTER_ORDER: DashboardItemType[] = [
  "action",
  "decision",
  "plan",
  "question",
];

export function getDashboardView(
  db: AppDatabase,
  filters: DashboardFilterInput = {},
  now: Date = new Date(),
): DashboardView {
  const categories = listCategories(db);
  const allItems = loadDashboardItems(db);
  const categoryCounts = new Map<number, number>();
  let urgentCount = 0;

  for (const item of allItems) {
    categoryCounts.set(
      item.category.id,
      (categoryCounts.get(item.category.id) ?? 0) + 1,
    );

    if (item.isUrgent) {
      urgentCount += 1;
    }
  }

  const requested = filters.show?.trim() ?? "";
  let kind: DashboardSwitchKind = "all";
  let activeCategory: CategoryView | null = null;
  let legacyType: DashboardItemType | null = null;

  if (requested === ACTION_ITEMS_FILTER) {
    legacyType = "action";
  } else if (requested === URGES_FILTER) {
    kind = "urges";
  } else if (requested) {
    const found = categories.find((category) => category.slug === requested);

    if (found) {
      kind = "category";
      activeCategory = found;
    }
  }

  const requestedType = filters.type?.trim() ?? "";
  const activeType = isItemType(requestedType)
    ? requestedType
    : legacyType;
  const people = collectDashboardPeople(allItems);
  const requestedName = filters.name?.trim() ?? "";
  const requestedNameKey = requestedName
    ? normalizePersonName(requestedName)
    : "";
  const activeName = requestedNameKey
    ? (people.get(requestedNameKey) ?? null)
    : null;
  const activeNameKey = activeName ? normalizePersonName(activeName) : null;
  const todayKey = utcDateKey(now);
  const requestedDate = filters.date?.trim() ?? "";
  const relativeDateFilter = DASHBOARD_DATE_FILTERS.find(
    (option) => option.key === requestedDate,
  );
  const customDate =
    !relativeDateFilter && requestedDate && isIsoDateKey(requestedDate)
      ? requestedDate
      : null;
  const activeDate = relativeDateFilter?.key ?? customDate ?? null;
  const activeDateKey = relativeDateFilter
    ? shiftUtcDateKey(todayKey, relativeDateFilter.daysAgo)
    : customDate;
  const dateFilters: DashboardDateFilterEntry[] = [
    {
      key: null,
      label: "All dates",
      active: activeDate === null,
    },
    ...DASHBOARD_DATE_FILTERS.map((option) => ({
      key: option.key,
      label: option.label,
      active: relativeDateFilter?.key === option.key,
    })),
  ];

  const scopedItems = allItems.filter((item) => {
    if (kind === "urges") {
      return item.isUrgent;
    }

    if (kind === "category" && activeCategory) {
      return item.category.id === activeCategory.id;
    }

    return true;
  });
  const namedItems = activeNameKey
    ? scopedItems.filter((item) => itemInvolvesPerson(item, activeNameKey))
    : scopedItems;
  const datedItems = activeDateKey
    ? namedItems.filter(
        (item) => utcDateKey(item.effectiveDate) === activeDateKey,
      )
    : namedItems;
  const typeCounts = new Map<DashboardItemType, number>();

  for (const item of datedItems) {
    typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1);
  }

  const typeFilters: DashboardTypeFilterEntry[] = [
    {
      type: null,
      label: "All types",
      count: datedItems.length,
      active: activeType === null,
    },
    ...DASHBOARD_TYPE_FILTER_ORDER.filter(
      (type) => (typeCounts.get(type) ?? 0) > 0 || type === activeType,
    ).map((type) => ({
      type,
      label: ITEM_TYPE_LABELS[type],
      count: typeCounts.get(type) ?? 0,
      active: activeType === type,
    })),
  ];
  const items = activeType
    ? datedItems.filter((item) => item.type === activeType)
    : datedItems;
  const scopeKey =
    kind === "category" && activeCategory
      ? activeCategory.slug
      : kind === "all"
        ? "all"
        : URGES_FILTER;
  const switchEntries: DashboardSwitchEntry[] = [
    {
      key: "all",
      label: "All items",
      count: allItems.length,
      kind: "all",
      tone: null,
      active: scopeKey === "all",
    },
  ];

  for (const category of categories) {
    const categoryCount = categoryCounts.get(category.id) ?? 0;

    if (
      categoryCount > 0 ||
      (kind === "category" && activeCategory?.id === category.id)
    ) {
      switchEntries.push({
        key: category.slug,
        label: category.name,
        count: categoryCount,
        kind: "category",
        tone: category.tone,
        active: scopeKey === category.slug,
      });
    }
  }

  switchEntries.push({
    key: URGES_FILTER,
    label: "Urges",
    count: urgentCount,
    kind: "urges",
    tone: null,
    active: scopeKey === URGES_FILTER,
  });

  const activeLabel =
    kind === "category"
      ? (activeCategory?.name ?? "Category")
      : kind === "urges"
        ? "Urges"
        : "All items";
  const activeDescription =
    kind === "category"
      ? (activeCategory?.description ?? "Items in this category.")
      : kind === "urges"
        ? "Every item marked urgent across all categories."
        : "All categories";
  const meetingIds = new Set(items.map((item) => item.meetingId));

  return {
    items,
    switchEntries,
    typeFilters,
    dateFilters,
    nameOptions: [...people.values()].sort((left, right) =>
      left.localeCompare(right),
    ),
    activeName,
    activeType,
    activeDate,
    scopeKey,
    activeFilter: {
      key: scopeKey,
      kind,
      label: activeLabel,
      description: activeDescription,
      category: activeCategory,
    },
    totalItemCount: allItems.length,
    meetingCount: meetingIds.size,
  };
}
