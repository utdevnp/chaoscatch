import { createDatabase } from "../lib/db/client";
import { distillAllMeetings } from "../lib/knowledge/distiller";
import { createConfiguredCompletion } from "../lib/meetings/configured-extractor";

async function main() {
  const connection = createDatabase();

  try {
    const complete = createConfiguredCompletion(connection.db);

    if (!complete) {
      console.error(
        "DeepSeek is not configured. Save a key in Settings or set DEEPSEEK_API_KEY.",
      );
      process.exitCode = 1;
      return;
    }

    const result = await distillAllMeetings(connection.db, complete);
    console.log(JSON.stringify(result, null, 2));
  } finally {
    connection.close();
  }
}

main().catch((error: unknown) => {
  console.error(
    "Knowledge distillation failed:",
    error instanceof Error ? error.message : "unknown error",
  );
  process.exitCode = 1;
});
