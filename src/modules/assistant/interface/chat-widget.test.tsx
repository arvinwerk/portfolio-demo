import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ACQUAINTANCE_QUESTION,
  DOOR_QUESTION,
  RECRUITER_PROMPT,
  WAIT_PLACEHOLDER,
  WAIT_REPLY,
  WINDOW_INTRO,
  WINDOW_TITLE,
} from "../domain/visitor-door";

const chat = vi.hoisted(() => ({
  sendMessage: vi.fn(),
  setMessages: vi.fn(),
  stop: vi.fn(),
  status: "ready" as "ready" | "submitted" | "streaming",
  messages: [] as {
    id: string;
    role: "assistant" | "user";
    parts: { type: string; state?: string; text: string }[];
  }[],
}));

vi.mock("@ai-sdk/react", () => ({
  useChat: () => ({
    messages: chat.messages,
    sendMessage: chat.sendMessage,
    setMessages: (next: typeof chat.messages) => {
      chat.setMessages(next);
      chat.messages = next;
    },
    stop: chat.stop,
    status: chat.status,
    error: undefined,
  }),
}));

import { ChatWidget } from "./chat-widget";

describe("ChatWidget", () => {
  beforeEach(() => {
    cleanup();
    chat.sendMessage.mockClear();
    chat.setMessages.mockClear();
    chat.stop.mockClear();
    chat.status = "ready";
    chat.messages = [];
  });

  it("opent meteen met een vraag in het venster", () => {
    const { container } = render(<ChatWidget />);

    const dialog = screen.getByRole("dialog", { name: WINDOW_TITLE });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute("aria-modal", "false");
    expect(dialog.className).not.toContain("inset-0");
    expect(screen.getByText(WINDOW_INTRO)).toBeInTheDocument();
    expect(screen.getByText("Hoi, ik ben Noor. Waar kan ik je mee helpen?")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Bericht" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ik zoek een developer" })).toBeInTheDocument();
    expect(screen.getByText(DOOR_QUESTION)).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(document.body.style.position).toBe("");
    expect(document.body.style.paddingBottom).not.toBe("");
    expect(container.querySelector(".bg-ink\\/60")).toBeNull();
    expect(chat.sendMessage).not.toHaveBeenCalled();
  });

  it("stuurt de woorden van een recruiter als vaardigheidsvraag", () => {
    render(<ChatWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Ik zoek een developer" }));

    expect(screen.getByText(RECRUITER_PROMPT)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ik zoek een developer" })).not.toBeInTheDocument();
    expect(screen.queryByText(DOOR_QUESTION)).not.toBeInTheDocument();
    expect(screen.getByText("Noem de vaardigheden. Ik zeg of ze in het profiel staan.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Opnieuw beginnen" })).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "Bericht" }), { target: { value: "Angular" } });
    fireEvent.click(screen.getByRole("button", { name: "Verstuur" }));

    expect(chat.sendMessage).toHaveBeenCalledWith({ text: "Kun je ook Angular?" });
  });

  it("vraagt voor een bekende meteen naar het huidige werk", () => {
    render(<ChatWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Ik ken Noor al" }));

    expect(screen.getByText("Ik vertel waar ik nu werk en wat ik doe.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ik ken Noor al" })).not.toBeInTheDocument();
    expect(chat.sendMessage).toHaveBeenCalledWith({ text: ACQUAINTANCE_QUESTION });
  });

  it("zet opnieuw beginnen terug naar de eerste groet", () => {
    chat.messages = [{ id: "vraag", role: "user", parts: [{ type: "text", text: "Kun je ook Angular?" }] }];
    render(<ChatWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Opnieuw beginnen" }));

    expect(screen.getByText("Hoi, ik ben Noor. Waar kan ik je mee helpen?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ik zoek een developer" })).toBeInTheDocument();
    expect(chat.setMessages).toHaveBeenCalledWith([]);
  });

  it("sluit het venster en nodigt daarna opnieuw uit", () => {
    render(<ChatWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Sluiten" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Stel een vraag over dit profiel.")).toBeInTheDocument();
    expect(document.body.style.paddingBottom).toBe("");
    expect(document.documentElement.style.scrollPaddingBottom).toBe("");

    fireEvent.click(screen.getByRole("button", { name: "Chat openen" }));
    expect(screen.getByRole("dialog", { name: WINDOW_TITLE })).toBeInTheDocument();
  });

  it("opent het venster als de kop de chat vraagt", () => {
    render(<ChatWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Sluiten" }));
    fireEvent(window, new Event("portfolio-chat-open"));
    expect(screen.getByRole("dialog", { name: WINDOW_TITLE })).toBeInTheDocument();
  });

  it("toont een wachtzin tot het eerste antwoord binnen is", () => {
    chat.status = "submitted";
    chat.messages = [{ id: "vraag", role: "user", parts: [{ type: "text", text: "Wie ben je?" }] }];

    render(<ChatWidget />);

    expect(screen.getByText("Wie ben je?")).toBeInTheDocument();
    expect(screen.getByText(WAIT_REPLY)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Bericht" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Bericht" })).toHaveAttribute("placeholder", WAIT_PLACEHOLDER);
    expect(screen.queryByRole("button", { name: "Ik zoek een developer" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: WINDOW_TITLE })).toHaveAttribute("aria-busy", "true");
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(chat.stop).toHaveBeenCalled();
  });

  it("toont een binnenkomend antwoord en kan de stream stoppen", () => {
    chat.status = "streaming";
    chat.messages = [{ id: "answer", role: "assistant", parts: [{ type: "text", text: "Ik ben" }] }];

    render(<ChatWidget />);

    expect(screen.getByText("Ik ben")).toBeInTheDocument();
    expect(screen.queryByText(WAIT_REPLY)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(chat.stop).toHaveBeenCalled();
  });
});
