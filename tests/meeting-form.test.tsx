// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MeetingForm } from "@/components/meeting-form";
import { RetryButton } from "@/components/retry-button";

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

function fillForm() {
  const title = screen.getByLabelText(/Meeting title/) as HTMLInputElement;
  const date = screen.getByLabelText(/Meeting date/) as HTMLInputElement;
  const transcript = screen.getByLabelText(/^Transcript/) as HTMLTextAreaElement;
  const actions = screen.getByLabelText(
    /TL;DR action items/,
  ) as HTMLTextAreaElement;

  fireEvent.change(title, { target: { value: "Launch review" } });
  fireEvent.change(date, { target: { value: "2026-10-01" } });
  fireEvent.change(transcript, {
    target: { value: "Alex: We will launch on October 14." },
  });
  fireEvent.change(actions, {
    target: { value: "- Priya to send the plan" },
  });

  return { title, date, transcript, actions };
}

function response({
  ok,
  status,
  body,
}: {
  ok: boolean;
  status: number;
  body: unknown;
}) {
  return {
    ok,
    status,
    json: async () => body,
  } as Response;
}

beforeEach(() => {
  navigation.push.mockReset();
  navigation.refresh.mockReset();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("meeting ingestion form", () => {
  it("submits the pasted fields and navigates to the new meeting", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      response({
        ok: true,
        status: 201,
        body: { meeting: { id: 12 } },
      }),
    );
    render(<MeetingForm />);
    fillForm();

    fireEvent.click(
      screen.getByRole("button", { name: /Extract meeting intelligence/ }),
    );

    await waitFor(() => {
      expect(navigation.push).toHaveBeenCalledWith("/meetings/12");
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/meetings",
      expect.objectContaining({ method: "POST" }),
    );
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(request.body))).toEqual({
      title: "Launch review",
      meetingDate: "2026-10-01",
      transcript: "Alex: We will launch on October 14.",
      tldrActions: "- Priya to send the plan",
    });
  });

  it("shows field errors without clearing what the user pasted", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      response({
        ok: false,
        status: 400,
        body: {
          error: {
            message: "Check the meeting details and try again.",
            fields: { transcript: ["Paste a meeting transcript."] },
          },
        },
      }),
    );
    render(<MeetingForm />);
    const { transcript } = fillForm();

    fireEvent.click(
      screen.getByRole("button", { name: /Extract meeting intelligence/ }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Check the meeting details",
    );
    expect(screen.getByText("Paste a meeting transcript.")).toBeInTheDocument();
    expect(transcript.value).toBe("Alex: We will launch on October 14.");
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("opens the saved meeting when extraction fails after ingestion", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      response({
        ok: false,
        status: 502,
        body: {
          error: { message: "DeepSeek could not complete the extraction." },
          meetingId: 21,
        },
      }),
    );
    render(<MeetingForm />);
    fillForm();

    fireEvent.click(
      screen.getByRole("button", { name: /Extract meeting intelligence/ }),
    );

    await waitFor(() => {
      expect(navigation.push).toHaveBeenCalledWith("/meetings/21");
    });
  });

  it("points to Settings when extraction has no configured key", async () => {
    vi.mocked(fetch).mockResolvedValue(
      response({
        ok: false,
        status: 503,
        body: {
          error: {
            code: "CONFIGURATION_ERROR",
            message:
              "DeepSeek is not configured. Add an API key in Settings and try again.",
          },
        },
      }),
    );
    render(<MeetingForm />);
    const { transcript } = fillForm();

    fireEvent.click(
      screen.getByRole("button", { name: /Extract meeting intelligence/ }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Add an API key in Settings",
    );
    expect(
      screen.getByRole("link", { name: /Open Settings/ }),
    ).toHaveAttribute("href", "/settings");
    expect(transcript.value).toBe("Alex: We will launch on October 14.");
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("disables the submit action while the extraction is pending", async () => {
    let resolveFetch!: (value: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.mocked(fetch).mockReturnValue(pending);
    render(<MeetingForm />);
    fillForm();

    fireEvent.click(
      screen.getByRole("button", { name: /Extract meeting intelligence/ }),
    );

    const busyButton = await screen.findByRole("button", {
      name: /Extracting meeting/,
    });
    expect(busyButton).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "DeepSeek is reading the transcript",
    );

    resolveFetch(
      response({ ok: true, status: 201, body: { meeting: { id: 5 } } }),
    );
    await waitFor(() => {
      expect(navigation.push).toHaveBeenCalledWith("/meetings/5");
    });
  });
});

describe("retry action", () => {
  it("requests a retry and refreshes the meeting view", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      response({ ok: true, status: 200, body: { meeting: { id: 8 } } }),
    );
    render(<RetryButton meetingId={8} />);

    fireEvent.click(screen.getByRole("button", { name: /Try extraction again/ }));

    await waitFor(() => {
      expect(navigation.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/meetings/8/retry", {
      method: "POST",
    });
  });

  it("shows a missing-configuration message without refreshing", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      response({
        ok: false,
        status: 503,
        body: {
          error: {
            code: "CONFIGURATION_ERROR",
            message:
              "DeepSeek is not configured. Add an API key in Settings and try again.",
          },
        },
      }),
    );
    render(<RetryButton meetingId={8} />);

    fireEvent.click(screen.getByRole("button", { name: /Try extraction again/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Add an API key in Settings",
    );
    expect(
      screen.getByRole("link", { name: /Open Settings/ }),
    ).toHaveAttribute("href", "/settings");
    expect(navigation.refresh).not.toHaveBeenCalled();
  });
});
