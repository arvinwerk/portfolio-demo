// @vitest-environment node

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("qwen/Modelfile", () => {
  it("bouwt het lokale model uit qwen2.5:0.5b", () => {
    const source = readFileSync(path.join(process.cwd(), "qwen", "Modelfile"), "utf8");
    expect(source).toContain("FROM qwen2.5:0.5b");
    expect(source).not.toContain("FROM qwen2.5:3b");
    expect(source).toContain("PARAMETER num_ctx 4096");
  });

  it("laat de chatsessie en de route lang genoeg wachten op een koude start", () => {
    const session = readFileSync(
      path.join(process.cwd(), "src/modules/assistant/infrastructure/local-qwen-session.ts"),
      "utf8",
    );
    const route = readFileSync(path.join(process.cwd(), "src/app/api/chat/route.ts"), "utf8");
    expect(session).toContain("MODEL_TIMEOUT_MS = 70_000");
    expect(route).toContain("maxDuration = 80");
  });
});
