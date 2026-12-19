// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeepSeekKeyForm } from "@/components/deepseek-key-form";
import type { DeepSeekSettingsStatus } from "@/lib/meetings/settings";

const noneStatus: DeepSeekSettingsStatus = {
  configured: false,
  source: "none",
  savedAt: null,
  environmentConfigured: false,
};

const savedStatus: DeepSeekSettingsStatus = {
  configured: true,
  source: "saved",
  savedAt: "2026-12-19T13:00:00.000Z",
  environmentConfigured: true,
};

const environmentStatus: DeepSeekSettingsStatus = {
  configured: true,
  source: "environment",
  savedAt: null,
  environmentConfigured: true,
};

function response(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DeepSeek key settings", () => {
  it("starts disabled, saves a key without echoing it, and updates the status", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      response({
        settings: savedStatus,
      }),
    );
    render(<DeepSeekKeyForm initialStatus={noneStatus} />);

    const saveButton = screen.getByRole("button", { name: "Save key" });
    expect(saveButton).toBeDisabled();
    expect(screen.getByText("No key configured")).toBeInTheDocument();

    const input = screen.getByLabelText("DeepSeek API key");
    expect(input).toHaveAttribute("type", "password");
    fireEvent.change(input, {
      target: { value: "  sk-ui-saved-secret  " },
    });
    expect(saveButton).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Show API key" }));
    expect(input).toHaveAttribute("type", "text");

    fireEvent.click(saveButton);

    expect(await screen.findByText("Saved key active")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "API key saved. New extractions will use it.",
    );
    expect(input).toHaveValue("");
    expect(screen.getByRole("button", { name: "Remove saved key" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/settings/deepseek",
      expect.objectContaining({ method: "PUT" }),
    );
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(request.body))).toEqual({
      apiKey: "sk-ui-saved-secret",
    });
    expect(
      screen.queryByText("sk-ui-saved-secret"),
    ).not.toBeInTheDocument();
  });

  it("shows validation feedback while keeping the entered key", async () => {
    vi.mocked(fetch).mockResolvedValue(
      response(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Check the API key and try again.",
            fields: { apiKey: ["The API key looks too short."] },
          },
        },
        400,
      ),
    );
    render(<DeepSeekKeyForm initialStatus={noneStatus} />);
    const input = screen.getByLabelText("DeepSeek API key");
    fireEvent.change(input, { target: { value: "sk-short" } });

    fireEvent.click(screen.getByRole("button", { name: "Save key" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Check the API key and try again.",
    );
    expect(
      screen.getByText("The API key looks too short."),
    ).toBeInTheDocument();
    expect(input).toHaveValue("sk-short");
    expect(screen.getByText("No key configured")).toBeInTheDocument();
  });

  it("removes a saved key and falls back to the environment key", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      response({ settings: environmentStatus }),
    );
    render(<DeepSeekKeyForm initialStatus={savedStatus} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Remove saved key" }),
    );

    await waitFor(() => {
      expect(screen.getByText("Using the server environment")).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/settings/deepseek", {
      method: "DELETE",
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Extractions now use the server environment key.",
    );
    expect(
      screen.queryByRole("button", { name: "Remove saved key" }),
    ).not.toBeInTheDocument();
  });

  it("surfaces a server failure when removing the key", async () => {
    vi.mocked(fetch).mockResolvedValue(
      response(
        {
          error: { message: "The saved API key could not be removed." },
        },
        500,
      ),
    );
    render(<DeepSeekKeyForm initialStatus={savedStatus} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Remove saved key" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The saved API key could not be removed.",
    );
    expect(screen.getByText("Saved key active")).toBeInTheDocument();
  });
});
