import { afterEach, describe, expect, it, vi } from "vitest";
import { ExtractionError } from "@/lib/meetings/errors";
import {
  createDeepSeekExtractor,
  createExtractionRunner,
  type ExtractionCompletion,
  type ExtractionMessage,
} from "@/lib/meetings/extractor";
import {
  baseInput,
  makeExtraction,
  testCategories,
} from "./helpers";

afterEach(() => {
  vi.unstubAllGlobals();
});

const extractionInput = {
  transcript: baseInput.transcript,
  tldrActions: baseInput.tldrActions,
  meetingDate: baseInput.meetingDate,
  categories: testCategories,
};

const validRaw = JSON.stringify(makeExtraction());

async function expectExtractionError(
  promise: Promise<unknown>,
  code: "provider" | "invalid_output",
) {
  try {
    await promise;
    throw new Error("Expected the extraction to fail");
  } catch (error) {
    expect(error).toBeInstanceOf(ExtractionError);
    expect((error as ExtractionError).code).toBe(code);
  }
}

describe("DeepSeek extraction runner", () => {
  it("calls the DeepSeek chat completions endpoint in JSON mode", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          id: "chatcmpl-test",
          object: "chat.completion",
          created: 1_790_000_000,
          model: "deepseek-chat",
          choices: [
            {
              index: 0,
              message: { role: "assistant", content: validRaw },
              finish_reason: "stop",
            },
          ],
          usage: {
            prompt_tokens: 100,
            completion_tokens: 100,
            total_tokens: 200,
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const extractor = createDeepSeekExtractor("test-key");

    await expect(extractor(extractionInput)).resolves.toEqual(
      makeExtraction(),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [requestInput, requestInit] = fetchMock.mock.calls[0] as unknown as [
      Request | string,
      RequestInit | undefined,
    ];
    const request =
      requestInput instanceof Request
        ? requestInput
        : new Request(String(requestInput), requestInit);
    const body = (await request.json()) as {
      model: string;
      response_format: { type: string };
      temperature: number;
    };

    expect(request.url).toBe("https://api.deepseek.com/chat/completions");
    expect(request.headers.get("authorization")).toBe("Bearer test-key");
    expect(body).toMatchObject({
      model: "deepseek-chat",
      response_format: { type: "json_object" },
      temperature: 0.1,
    });
  });

  it("sends the source material and reference date to the provider", async () => {
    const completion = vi.fn<ExtractionCompletion>().mockResolvedValue(validRaw);
    const extractor = createExtractionRunner(completion, {
      now: () => new Date("2026-09-30T12:00:00.000Z"),
    });

    const result = await extractor(extractionInput);

    expect(result).toEqual(makeExtraction());
    expect(completion).toHaveBeenCalledTimes(1);
    const messages = completion.mock.calls[0][0];
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("JSON");
    expect(messages[1].content).toContain("2026-10-01");
    expect(messages[1].content).toContain("backup date if legal review slips");
    expect(messages[1].content).toContain(
      "Priya to send the revised launch plan by Friday",
    );
    expect(messages[1].content).toContain('"name":"Development"');
  });

  it("uses the current date when the meeting has no date", async () => {
    const completion = vi
      .fn<ExtractionCompletion>()
      .mockResolvedValue(validRaw);
    const extractor = createExtractionRunner(completion, {
      now: () => new Date("2026-09-30T12:00:00.000Z"),
    });

    await extractor({ ...extractionInput, meetingDate: null });

    expect(completion.mock.calls[0][0][1].content).toContain(
      '"referenceDate":"2026-09-30"',
    );
  });

  it("makes one corrective call when the first response is invalid", async () => {
    const completion = vi
      .fn<ExtractionCompletion>()
      .mockResolvedValueOnce("not json at all")
      .mockResolvedValueOnce(validRaw);
    const extractor = createExtractionRunner(completion);

    await expect(extractor(extractionInput)).resolves.toEqual(
      makeExtraction(),
    );

    expect(completion).toHaveBeenCalledTimes(2);
    const correctionMessages = completion.mock.calls[1][0] as ExtractionMessage[];
    expect(correctionMessages).toHaveLength(4);
    expect(correctionMessages[2]).toEqual({
      role: "assistant",
      content: "not json at all",
    });
    expect(correctionMessages[3].role).toBe("user");
    expect(correctionMessages[3].content).toContain("not valid JSON");
  });

  it("rejects a paraphrase and gives the correction call a grounding reason", async () => {
    const invalid = makeExtraction();
    invalid.questions[0].citations[0].quote = "Do we have a fallback date?";
    const completion = vi
      .fn<ExtractionCompletion>()
      .mockResolvedValueOnce(JSON.stringify(invalid))
      .mockResolvedValueOnce(validRaw);
    const extractor = createExtractionRunner(completion);

    await extractor(extractionInput);

    const correction = completion.mock.calls[1][0][3].content;
    expect(correction).toContain("not found verbatim");
    expect(correction).not.toContain("Do we have a fallback date?");
  });

  it("stops after the corrective call and reports invalid output", async () => {
    const invalid = makeExtraction();
    invalid.questions[0].citations[0].quote = "not in the source";
    const completion = vi
      .fn<ExtractionCompletion>()
      .mockResolvedValue(JSON.stringify(invalid));
    const extractor = createExtractionRunner(completion);

    await expectExtractionError(
      extractor(extractionInput),
      "invalid_output",
    );
    expect(completion).toHaveBeenCalledTimes(2);
  });

  it("does not make a correction call when the provider request fails", async () => {
    const completion = vi
      .fn<ExtractionCompletion>()
      .mockRejectedValue(new Error("socket hang up"));
    const extractor = createExtractionRunner(completion);

    await expectExtractionError(extractor(extractionInput), "provider");
    expect(completion).toHaveBeenCalledTimes(1);
  });

  it("does not include source or quote text in the thrown error", async () => {
    const invalid = makeExtraction();
    invalid.questions[0].citations[0].quote = "this quote should not leak";
    const completion = vi
      .fn<ExtractionCompletion>()
      .mockResolvedValue(JSON.stringify(invalid));
    const extractor = createExtractionRunner(completion);

    let thrown: unknown;

    try {
      await extractor(extractionInput);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(ExtractionError);
    const message = (thrown as Error).message;
    expect(message).not.toContain("this quote should not leak");
    expect(message).not.toContain("Do we have a backup date");
  });
});
