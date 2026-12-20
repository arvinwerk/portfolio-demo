"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type RefObject } from "react";
import {
  DOOR_QUESTION,
  WAIT_PLACEHOLDER,
  WAIT_REPLY,
  WINDOW_INTRO,
  WINDOW_TITLE,
  recruiterQuestion,
  visitorDoors,
  type DoorOpening,
  type VisitorDoor,
} from "../domain/visitor-door";
import { readableChatError } from "./client-error";

export function ChatWidget({ name = "Noor Linden" }: { name?: string }) {
  const [open, setOpen] = useState(true);
  const [door, setDoor] = useState<VisitorDoor>("stranger");
  const [started, setStarted] = useState(false);
  const [focusInput, setFocusInput] = useState(false);
  const [input, setInput] = useState("");
  const titleId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const doors = useMemo(() => visitorDoors(name), [name]);
  const opening = doors.find((item) => item.id === door) ?? doors[0];
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        fetch: async (input, init) => readableChatError(await fetch(input, init)),
      }),
    [],
  );
  const { messages, sendMessage, setMessages, stop, status, error } = useChat({ messages: [], transport });
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (!open) {
      return;
    }

    if (focusInput) {
      inputRef.current?.focus();
      setFocusInput(false);
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, focusInput]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || (messages.length === 0 && !busy)) {
      return;
    }
    list.scrollTop = list.scrollHeight;
  }, [messages, open, status, door, busy, started]);

  useEffect(() => {
    const openChat = () => {
      setOpen(true);
      setFocusInput(true);
    };
    window.addEventListener("portfolio-chat-open", openChat);
    return () => window.removeEventListener("portfolio-chat-open", openChat);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    if (!open) {
      html.style.scrollPaddingBottom = "";
      body.style.paddingBottom = "";
      return;
    }

    const shell = shellRef.current;
    if (!shell) {
      return;
    }

    const applySpace = () => {
      const space = `${Math.ceil(shell.getBoundingClientRect().height + 24)}px`;
      const scrollY = window.scrollY;
      const narrow = typeof window.matchMedia === "function" && window.matchMedia("(max-width: 639px)").matches;
      html.style.scrollPaddingBottom = narrow ? space : "";
      body.style.paddingBottom = space;
      if (window.scrollY !== scrollY) {
        window.scrollTo({ top: scrollY, left: 0, behavior: "instant" });
      }
    };
    applySpace();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(applySpace);
    observer?.observe(shell);
    window.addEventListener("resize", applySpace);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", applySpace);
      html.style.scrollPaddingBottom = "";
      body.style.paddingBottom = "";
    };
  }, [open, door, messages.length, error]);

  function choose(id: VisitorDoor) {
    const next = doors.find((item) => item.id === id);
    if (!next) {
      return;
    }
    setDoor(id);
    setStarted(true);
    setInput("");
    if (busy) {
      void stop();
    }
    setMessages([]);
    if (next.question) {
      sendMessage({ text: next.question });
    }
    setFocusInput(true);
  }

  function resetConversation() {
    if (busy) {
      void stop();
    }
    setDoor("stranger");
    setStarted(false);
    setInput("");
    setMessages([]);
    setFocusInput(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy || !opening) {
      return;
    }
    sendMessage({ text: door === "recruiter" ? recruiterQuestion(text) : text });
    setStarted(true);
    setInput("");
  }

  function toggleFromButton() {
    setOpen((current) => {
      if (current) {
        return false;
      }
      setFocusInput(true);
      return true;
    });
  }

  return (
    <div
      ref={shellRef}
      className={
        open
          ? "fixed inset-x-3 bottom-3 z-40 flex flex-col items-stretch sm:inset-x-auto sm:right-6 sm:bottom-6 sm:left-auto sm:items-end"
          : "fixed right-4 bottom-4 z-40 sm:right-8 sm:bottom-6"
      }
    >
      {open && opening ? (
        <section
          className="chat-window flex max-h-[min(26rem,calc(100dvh-7rem))] w-full flex-col overflow-hidden border border-primary/20 bg-paper shadow-card sm:max-h-[min(34rem,calc(100dvh-3rem))] sm:w-[min(32rem,calc(100vw-3rem))]"
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          aria-busy={busy}
        >
          <Conversation
            titleId={titleId}
            opening={opening}
            doors={doors}
            started={started}
            messages={messages}
            busy={busy}
            error={error?.message}
            input={input}
            inputRef={inputRef}
            listRef={listRef}
            endRef={endRef}
            onClose={() => setOpen(false)}
            onChoose={choose}
            onReset={resetConversation}
            onInput={setInput}
            onSubmit={submit}
            onStop={() => void stop()}
          />
        </section>
      ) : (
        <div className="flex items-end justify-end gap-3">
          <p className="max-w-52 rounded-2xl border border-primary/15 bg-white px-3 py-2 text-sm text-ink shadow-material">
            Stel een vraag over dit profiel.
          </p>
          <button
            type="button"
            className="chat-launcher flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-material"
            aria-expanded={false}
            onClick={toggleFromButton}
          >
            <span className="sr-only">Chat openen</span>
            <ChatIcon />
          </button>
        </div>
      )}
      {open ? (
        <button
          type="button"
          className="mt-3 ml-auto hidden h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-material sm:flex"
          aria-expanded={true}
          aria-controls={titleId}
          onClick={toggleFromButton}
        >
          <span className="sr-only">Chat sluiten</span>
          <ChatIcon />
        </button>
      ) : null}
    </div>
  );
}

function Conversation({
  titleId,
  opening,
  doors,
  started,
  messages,
  busy,
  error,
  input,
  inputRef,
  listRef,
  endRef,
  onClose,
  onChoose,
  onReset,
  onInput,
  onSubmit,
  onStop,
}: {
  titleId: string;
  opening: DoorOpening;
  doors: readonly DoorOpening[];
  started: boolean;
  messages: UIMessage[];
  busy: boolean;
  error: string | undefined;
  input: string;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  listRef: RefObject<HTMLDivElement | null>;
  endRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onChoose: (id: VisitorDoor) => void;
  onReset: () => void;
  onInput: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onStop: () => void;
}) {
  const showDoors = !started && messages.length === 0 && !busy;
  const showReset = started || messages.length > 0;
  const waiting = waitingForAnswer(messages, busy);

  return (
    <>
      <header className="flex items-start justify-between gap-3 bg-primary px-5 py-4 text-white">
        <div>
          <h2 id={titleId} className="font-display text-lg font-semibold text-white">
            {WINDOW_TITLE}
          </h2>
          <p className="text-sm text-white/90">{WINDOW_INTRO}</p>
        </div>
        <button type="button" className="px-2 py-1 text-sm text-white" onClick={onClose}>
          Sluiten
        </button>
      </header>
      <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
        <p className="font-display text-2xl leading-snug text-ink">{opening.prompt}</p>
        {messages.map((message) => (
          <Message key={message.id} message={message} busy={busy} last={message.id === messages.at(-1)?.id} />
        ))}
        {waiting ? <WaitingReply /> : null}
        {showDoors ? (
          <div>
            <p className="font-ui text-[11px] tracking-[0.18em] text-primary uppercase">{DOOR_QUESTION}</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={DOOR_QUESTION}>
              {doors.map((item) => {
                const selected = item.id === opening.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    className={`border px-3 py-1.5 text-left text-sm ${
                      selected ? "border-primary bg-primary text-white" : "border-ink/20 bg-white text-ink"
                    }`}
                    onClick={() => onChoose(item.id)}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-sm text-muted">{opening.line}</p>
          </div>
        ) : messages.length === 0 ? (
          <p className="text-sm text-muted">{opening.line}</p>
        ) : null}
        {showReset ? (
          <div className="flex items-center justify-between gap-3">
            <p className="font-ui text-[11px] tracking-[0.18em] text-primary uppercase">{opening.hint}</p>
            <button type="button" className="border border-ink/20 px-3 py-1 text-xs tracking-[0.12em] uppercase" onClick={onReset}>
              Opnieuw beginnen
            </button>
          </div>
        ) : null}
        <div ref={endRef} />
      </div>
      {error ? <p className="px-5 py-2 text-sm text-primary">{error}</p> : null}
      <form className="flex items-end gap-2 border-t border-ink/10 p-4" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="chat-bericht">
          Bericht
        </label>
        <textarea
          id="chat-bericht"
          ref={inputRef}
          rows={2}
          value={input}
          disabled={busy}
          placeholder={busy ? WAIT_PLACEHOLDER : opening.placeholder}
          className={`min-h-14 min-w-0 flex-1 resize-none border-2 px-3 py-2 outline-none ${
            busy
              ? "border-ink/10 bg-ink/5 text-muted"
              : "border-ink/15 text-ink focus:border-primary"
          }`}
          onChange={(event) => onInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        {/* type="button" zodat Stop niet tijdens de klik in een submit-knop verandert. */}
        {busy ? (
          <button type="button" className="bg-ink px-4 py-3 text-sm text-white" onClick={onStop}>
            Stop
          </button>
        ) : (
          <button
            type="button"
            className="bg-action px-4 py-3 text-sm font-medium text-white uppercase"
            onClick={(event) => event.currentTarget.form?.requestSubmit()}
          >
            Verstuur
          </button>
        )}
      </form>
    </>
  );
}

function waitingForAnswer(messages: UIMessage[], busy: boolean): boolean {
  if (!busy) {
    return false;
  }
  const last = messages.at(-1);
  if (!last || last.role === "user") {
    return true;
  }
  return last.parts.every((part) => part.type !== "text" || part.text.length === 0);
}

function WaitingReply() {
  return (
    <div className="max-w-[85%] bg-white px-3 py-2 text-ink shadow-material" aria-live="polite">
      <p>{WAIT_REPLY}</p>
      <span className="mt-2 flex gap-1" aria-hidden="true">
        <span className="chat-wait-dot h-1.5 w-1.5 rounded-full bg-primary" />
        <span className="chat-wait-dot h-1.5 w-1.5 rounded-full bg-primary" />
        <span className="chat-wait-dot h-1.5 w-1.5 rounded-full bg-primary" />
      </span>
    </div>
  );
}

function Message({ message, busy, last }: { message: UIMessage; busy: boolean; last: boolean }) {
  const text = message.parts.flatMap((part) => (part.type === "text" ? [part.text] : []));
  if (text.length === 0) {
    return null;
  }

  return (
    <p
      className={`max-w-[85%] px-3 py-2 whitespace-pre-wrap ${
        message.role === "user" ? "ml-auto bg-primary text-white" : "bg-white text-ink shadow-material"
      }`}
    >
      {text.join("")}
      {busy && last && message.role === "assistant" ? (
        <span className="ml-1 inline-block h-4 w-1 animate-pulse bg-primary align-middle" aria-hidden="true" />
      ) : null}
    </p>
  );
}

function ChatIcon() {
  return (
    <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 5.5h14v9.2H8.2L5 17.8V5.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}
