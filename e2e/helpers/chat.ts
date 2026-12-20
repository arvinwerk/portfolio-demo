import { expect, type Page, type Route } from "@playwright/test";

export {
  ACQUAINTANCE_PROMPT,
  ACQUAINTANCE_QUESTION,
  RECRUITER_PLACEHOLDER,
  RECRUITER_PROMPT,
  WAIT_PLACEHOLDER,
  WAIT_REPLY,
  WINDOW_INTRO,
  WINDOW_TITLE,
  strangerPrompt,
} from "../../src/modules/assistant/domain/visitor-door";

export const STREAM_HEADERS = {
  "content-type": "text/event-stream; charset=utf-8",
  "cache-control": "no-cache",
  "x-vercel-ai-ui-message-stream": "v1",
};

type PostedMessage = {
  role?: string;
  parts?: { type?: string; text?: string }[];
};

export function sse(events: readonly unknown[]): string {
  return `${events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("")}data: [DONE]\n\n`;
}

export function assistantText(text: string, messageId = "antwoord"): string {
  const id = "tekst";
  return sse([
    { type: "start", messageId },
    { type: "start-step" },
    { type: "text-start", id },
    { type: "text-delta", id, delta: text },
    { type: "text-end", id },
    { type: "finish-step" },
    { type: "finish", finishReason: "stop" },
  ]);
}

export function streamError(errorText: string): string {
  return sse([
    { type: "start", messageId: "fout" },
    { type: "error", errorText },
  ]);
}

export function postedTexts(body: { messages?: PostedMessage[] }): string[] {
  return (body.messages ?? []).map((message) =>
    (message.parts ?? [])
      .flatMap((part) => (part.type === "text" && typeof part.text === "string" ? [part.text] : []))
      .join(""),
  );
}

export async function mockChat(page: Page, respond: (route: Route) => Promise<void>) {
  await page.route("**/api/chat", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    await respond(route);
  });
}

export async function openChat(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Stel een vraag" });
  if (!(await dialog.isVisible())) {
    const opener = page.getByRole("button", { name: "Chat openen" });
    if (await opener.isVisible()) {
      await opener.click();
    } else {
      await page.getByRole("button", { name: "Stel een vraag", exact: true }).click();
    }
  }
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "Bericht" })).toBeVisible();
  return dialog;
}

export async function sendChat(dialog: ReturnType<Page["getByRole"]>, text: string) {
  const field = dialog.getByRole("textbox", { name: "Bericht" });
  await field.fill(text);
  await field.press("Enter");
}
