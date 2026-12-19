// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ItemGroupsView } from "@/components/item-groups";
import { StatusBadge } from "@/components/status-badge";
import type { ItemGroups } from "@/lib/meetings/read";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const citation = {
  source: "transcript" as const,
  quote: "Let's go with October 14 for the launch.",
  speaker: "Alex",
  timestamp: "00:12:30",
};

const groups: ItemGroups = {
  questions: [
    {
      id: 1,
      text: "What is the backup launch date?",
      saidBy: "Alex",
      owner: null,
      dueDate: null,
      involvedPeople: ["Alex"],
      isUrgent: false,
      citations: [citation],
    },
  ],
  plans: [
    {
      id: 2,
      text: "Send the revised launch plan.",
      saidBy: "Priya",
      owner: "Priya",
      dueDate: "by Friday",
      involvedPeople: ["Priya"],
      isUrgent: false,
      citations: [
        {
          ...citation,
          quote: "I can send the revised launch plan by Friday.",
          speaker: "Priya",
          timestamp: null,
        },
      ],
    },
  ],
  decisions: [
    {
      id: 3,
      text: "Use October 14 as the launch date.",
      saidBy: "Alex",
      owner: null,
      dueDate: null,
      involvedPeople: ["Alex"],
      isUrgent: false,
      rationale: "It leaves time for the pricing review.",
      citations: [citation],
    },
  ],
  actionItems: [
    {
      id: 4,
      text: "Book the pricing review.",
      saidBy: "Jordan",
      owner: "Jordan",
      dueDate: "next Tuesday",
      involvedPeople: ["Jordan"],
      isUrgent: false,
      source: "both",
      citations: [
        citation,
        {
          source: "tldr",
          quote: "- Jordan to book the pricing review",
          speaker: null,
          timestamp: null,
        },
      ],
    },
  ],
};

describe("meeting intelligence presentation", () => {
  it("renders all item types with their metadata and grounded citations", () => {
    render(<ItemGroupsView groups={groups} />);

    expect(
      screen.getByRole("heading", { name: /Action items/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Decisions/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Plans/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Open questions/ }),
    ).toBeInTheDocument();

    expect(screen.getByText("Book the pricing review.")).toBeInTheDocument();
    expect(screen.getAllByText("Jordan").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("next Tuesday")).toBeInTheDocument();
    expect(screen.getByText("TL;DR + transcript")).toBeInTheDocument();
    expect(screen.getAllByText("Priya").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("by Friday")).toBeInTheDocument();
    expect(screen.getAllByText("Said by").length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText("Responsible").length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText("Not stated").length).toBeGreaterThan(0);
    expect(screen.getByText("What is the backup launch date?")).toBeInTheDocument();
    expect(
      screen.getByText(/It leaves time for the pricing review/),
    ).toBeInTheDocument();

    expect(
      screen.getAllByText(/Let's go with October 14 for the launch./).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Alex").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("00:12:30").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("2 citations")).toHaveLength(1);
    expect(screen.getAllByText("1 citation").length).toBeGreaterThan(0);
  });

  it("omits groups that have no entries", () => {
    render(
      <ItemGroupsView
        groups={{
          questions: [],
          plans: [],
          decisions: [],
          actionItems: groups.actionItems,
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: /Action items/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /Decisions/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /Open questions/ }),
    ).not.toBeInTheDocument();
  });

  it("uses text labels for processing states as well as color", () => {
    render(<StatusBadge status="failed" />);
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
  });
});
