// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RelatedContextButton } from "@/components/related-context-button";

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

function contextMeeting(
  meetingId: number,
  title: string,
  date: string,
  actionItems: ReturnType<typeof contextItem>[] = [],
  body = "A topic summary.",
) {
  return {
    meetingId,
    title,
    meetingDate: date.slice(0, 10),
    createdAt: `${date}T09:00:00.000Z`,
    effectiveDate: `${date}T00:00:00.000Z`,
    summary: body,
    questions: [],
    plans: [],
    decisions: [],
    actionItems,
  };
}

function topicResponse(meetings: ReturnType<typeof contextMeeting>[]) {
  return {
    topic: {
      slug: "deployments-and-releases",
      name: "Deployments and Releases",
      category: {
        id: 2,
        slug: "infra-devops",
        name: "Infra / DevOps",
        tone: "blue" as const,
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
    <RelatedContextButton
      topicSlug="deployments-and-releases"
      topicName="Deployments and Releases"
      categoryName="Infra / DevOps"
      categoryTone="blue"
      currentMeetingId={2}
      currentItemType="action"
      currentItemId={22}
    />,
  );
}

describe("related context drawer", () => {
  it("splits the topic into earlier, current, and later meetings and highlights the current item", async () => {
    const earlier = contextMeeting(1, "Earlier sync", "2026-11-01", [
      contextItem(11, "Earlier action."),
    ]);
    const current = contextMeeting(2, "Meeting 1", "2026-12-19", [
      contextItem(21, "Other current action."),
      contextItem(22, "Deploy the code scan and related changes to Dev."),
    ]);
    const later = contextMeeting(3, "Later sync", "2027-01-10", [
      contextItem(33, "Later action."),
    ]);
    const fetchMock = vi.fn(async () =>
      Response.json(topicResponse([earlier, current, later])),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderTrigger();

    fireEvent.click(
      screen.getByRole("button", { name: /Related context/i }),
    );

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", {
        name: "Deployments and Releases",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Earlier sync")).toBeInTheDocument();
    expect(screen.getByText("Later sync")).toBeInTheDocument();
    expect(screen.getByText("Current item")).toBeInTheDocument();
    expect(
      screen.getByText("Deploy the code scan and related changes to Dev."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /The same topic thread, with the current item highlighted/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open full topic history/i }),
    ).toHaveAttribute("href", "/topics/deployments-and-releases");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/topics/deployments-and-releases",
    );
  });

  it("shows explicit empty earlier and later states", async () => {
    const current = contextMeeting(2, "Meeting 1", "2026-12-19", [
      contextItem(22, "Deploy the code scan."),
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(topicResponse([current]))),
    );
    renderTrigger();

    fireEvent.click(
      screen.getByRole("button", { name: /Related context/i }),
    );

    expect(
      await screen.findByText("No earlier meetings on this topic yet."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No later meetings yet/),
    ).toBeInTheDocument();
  });
});
