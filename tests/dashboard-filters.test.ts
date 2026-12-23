import { describe, expect, it } from "vitest";
import { buildDashboardHref } from "@/lib/dashboard-filters";

describe("Dashboard filter URLs", () => {
  it("omits the default all state", () => {
    expect(buildDashboardHref({})).toBe("/");
    expect(
      buildDashboardHref({ show: "all", type: null, name: null }),
    ).toBe("/");
  });

  it("combines scope, type, and name in a stable order", () => {
    expect(
      buildDashboardHref({
        show: "development",
        type: "action",
        name: "Utsab Luitel",
        date: "2026-12-18",
      }),
    ).toBe(
      "/?show=development&type=action&name=Utsab+Luitel&date=2026-12-18",
    );
  });

  it("supports each filter independently", () => {
    expect(buildDashboardHref({ show: "urges" })).toBe("/?show=urges");
    expect(buildDashboardHref({ type: "decision" })).toBe("/?type=decision");
    expect(buildDashboardHref({ name: "Priya" })).toBe("/?name=Priya");
    expect(buildDashboardHref({ date: "today" })).toBe("/?date=today");
    expect(buildDashboardHref({ date: "2026-12-18" })).toBe(
      "/?date=2026-12-18",
    );
  });
});
