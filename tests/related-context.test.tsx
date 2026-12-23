// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConversationActions } from "@/components/conversation-actions";

vi.mock("next/link", () => ({ default: "a" }));

const citation = {
  source: "transcript" as const,
  quote: "Deploy the code scan.",
  speaker: "Utsab",
  timestamp: null,
};

function contextItem(id: number, text: string) {
  return {
    id,
    text,
    saidBy: "Utsab",
    owner: "Utsab",
    dueDate: null,
    involvedPeople: ["Utsab"],
    isUrgent: false,
    citations: [citation],
    source: "both",
  };
}

function contextTopic(
  id: number,
  slug: string,
  name: string,
  actionItems: ReturnType<typeof contextItem>[] = [],
) {
  return {
    id,
    slug,
    name,
    summary: "A topic summary.",
    category: {
      id: 2,
      slug: "infra-devops",
      name: "Infra / DevOps",
      tone: "blue" as const,
    },
    questions: [],
    plans: [],
    decisions: [],
    actionItems,
  };
}

function contextMeeting(
  meetingId: number,
  title: string,
  date: string,
  topics: ReturnType<typeof contextTopic>[],
) {
  return {
    meetingId,
    title,
    meetingDate: date.slice(0, 10),
    createdAt: `${date}T09:00:00.000Z`,
    effectiveDate: `${date}T00:00:00.000Z`,
    dateIsFallback: false,
    topics,
  };
}

function relatedResponse(meetings: ReturnType<typeof contextMeeting>[]) {
  return {
    related: {
      conversation: { id: 7, title: "Release readiness" },
      current: {
        type: "action" as const,
        id: 22,
        meetingId: 2,
        topicId: 2,
        topicSlug: "deployments-and-releases",
        topicName: "Deployments and Releases",
      },
      meetings,
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderTrigger() {
  render(
    <ConversationActions
      threadId={7}
      threadTitle="Release readiness"
      categoryName="Infra / DevOps"
      categoryTone="blue"
      currentItemType="action"
      currentItemId={22}
    />,
  );
}

describe("conversation actions and related content drawer", () => {
  it("links the item to its conversation and reviews items from the whole conversation", async () => {
    const earlier = contextMeeting(1, "Earlier sync", "2026-11-01", [
      contextTopic(2, "deployments-and-releases", "Deployments and Releases", [
        contextItem(11, "Earlier action."),
      ]),
    ]);
    const current = contextMeeting(2, "Meeting 1", "2026-12-19", [
      contextTopic(2, "deployments-and-releases", "Deployments and Releases", [
        contextItem(21, "Other current action."),
        contextItem(22, "Deploy the code scan and related changes to Dev."),
      ]),
      contextTopic(3, "website-urls", "Website URLs", [
        contextItem(23, "Related work from another topic."),
      ]),
    ]);
    const later = contextMeeting(3, "Later sync", "2027-01-10", [
      contextTopic(2, "deployments-and-releases", "Deployments and Releases", [
        contextItem(33, "Later action."),
      ]),
    ]);
    const fetchMock = vi.fn(async () =>
      Response.json(relatedResponse([earlier, current, later])),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderTrigger();

    expect(
      screen.getByRole("link", {
        name: /Open conversation Release readiness/i,
      }),
    ).toHaveAttribute("href", "/threads/7");
    fireEvent.click(
      screen.getByRole("button", { name: /Related content/i }),
    );

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Release readiness" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Earlier sync")).toBeInTheDocument();
    expect(screen.getByText("Later sync")).toBeInTheDocument();
    expect(screen.getByText("Related work from another topic.")).toBeInTheDocument();
    expect(screen.getByText("Current item")).toBeInTheDocument();
    expect(
      screen.getByText("Deploy the code scan and related changes to Dev."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Conversation chain/i }),
    ).toHaveAttribute("href", "/threads/7");
    expect(
      screen.getByRole("link", { name: /Topic history/i }),
    ).toHaveAttribute("href", "/topics/deployments-and-releases");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/items/action/22/related-content",
    );

    fireEvent.click(screen.getByRole("button", { name: "This topic" }));

    expect(
      screen.queryByText("Related work from another topic."),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "This topic" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("shows explicit empty earlier and later states", async () => {
    const current = contextMeeting(2, "Meeting 1", "2026-12-19", [
      contextTopic(2, "deployments-and-releases", "Deployments and Releases", [
        contextItem(22, "Deploy the code scan."),
      ]),
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(relatedResponse([current]))),
    );
    renderTrigger();

    fireEvent.click(
      screen.getByRole("button", { name: /Related content/i }),
    );

    expect(
      await screen.findByText("No earlier meetings in this conversation yet."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No later meetings in this conversation yet."),
    ).toBeInTheDocument();
  });
});
