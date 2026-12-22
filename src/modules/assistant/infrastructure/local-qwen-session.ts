import "server-only";

import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { streamText, type TextStreamPart, type ToolSet } from "ai";
import type { AssistantCredentials } from "../application/assistant-credentials";
import { ASSISTANT_CHARTER } from "../domain/charter";
import type { TranscriptTurn } from "../domain/conversation";
import type { ProfileKnowledge } from "../domain/profile-knowledge";
import { recruiterBriefing } from "../domain/recruiter-briefing";
import { asksAboutWorkplaces, workHistoryAnswer } from "../domain/work-history";

const MODEL_TIMEOUT_MS = 70_000;

export function createLocalQwenSession(config: AssistantCredentials, knowledge: ProfileKnowledge, now: Date) {
  // De sleutel ondertekent het transcript. Het model krijgt hem niet.
  const model = createOpenAICompatible({
    name: "qwen",
    baseURL: config.baseUrl,
  }).chatModel(config.model);

  return {
    async stream(turns: TranscriptTurn[]) {
      const facts = await knowledge.facts();
      const question = turns.at(-1)?.text ?? "";
      const workplaces = asksAboutWorkplaces(question) ? workHistoryAnswer(facts.employers) : null;
      if (workplaces) {
        return { stream: spokenAnswer(workplaces) };
      }

      const briefing = recruiterBriefing(facts, now);
      const result = streamText({
        model,
        system: `${ASSISTANT_CHARTER}\n\n${briefing}`,
        messages: turns.map((turn) => ({ role: turn.role, content: turn.text })),
        temperature: 0.2,
        maxOutputTokens: 400,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
      });
      return { stream: result.stream };
    },
  };
}

function spokenAnswer(text: string): ReadableStream<TextStreamPart<ToolSet>> {
  const id = "antwoord";
  return new ReadableStream({
    start(controller) {
      controller.enqueue({ type: "start" });
      controller.enqueue({ type: "text-start", id });
      controller.enqueue({ type: "text-delta", id, text });
      controller.enqueue({ type: "text-end", id });
      controller.close();
    },
  });
}
