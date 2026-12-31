import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AgentTurn, UseAskAgentProps } from "./type";

/** Space left above the newest question once it is at the top of the log. */
const QUESTION_OFFSET = 16;

// Not `crypto.randomUUID`: that one is missing when the dev server is opened over plain http on the LAN.
const createVisitorId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

/**
 * One conversation that lives as long as the page. Nothing is written to the
 * browser, and nothing is requested until the visitor asks something.
 */
export const useAskAgent = ({ questions }: UseAskAgentProps) => {
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [draft, setDraft] = useState("");
  const chatRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const visitorId = useRef<string | undefined>(undefined);
  const conversationId = useRef<string | undefined>(undefined);
  const request = useRef<AbortController | undefined>(undefined);

  const latest = turns.at(-1);
  const busy = latest?.status === "searching" || latest?.status === "writing";
  // Only there to start the chat. They come back if nothing but errors came of it.
  const suggestions = turns.every((turn) => turn.status === "error") ? questions : [];

  useEffect(() => () => request.current?.abort(), []);

  // The floating widget is the same assistant and would sit on top of this chat.
  // While the attribute is set, `globals.css` hides it.
  useEffect(() => {
    const chat = chatRef.current;
    if (!chat) return;
    const root = document.documentElement;
    const observer = new IntersectionObserver(([entry]) => {
      root.toggleAttribute("data-ask-agent", entry?.isIntersecting ?? false);
    }, { threshold: 0.1 });
    observer.observe(chat);
    return () => {
      observer.disconnect();
      root.removeAttribute("data-ask-agent");
    };
  }, []);

  // Bring the newest question to the top and stay there: an answer is read from
  // its first line, so following it to the end would only be scrolled back.
  useEffect(() => {
    const log = logRef.current;
    const turn = log?.lastElementChild;
    if (!log || !latest || !(turn instanceof HTMLElement)) return;
    const target = turn.offsetTop - QUESTION_OFFSET;
    if (log.scrollTop < target) log.scrollTop = target;
  }, [latest]);

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;

    const id = turns.length;
    const update = (change: (turn: AgentTurn) => AgentTurn) =>
      setTurns((current) => current.map((turn) => (turn.id === id ? change(turn) : turn)));

    const controller = new AbortController();
    request.current = controller;
    visitorId.current ??= createVisitorId();
    setDraft("");
    setTurns((current) => [...current, { id, question, answer: "", status: "searching" }]);

    const startedAt = performance.now();
    let foundAt = startedAt;
    let failure: string | undefined;

    try {
      const { askAgent } = await import("~/lib/agent-chat");
      await askAgent({
        question,
        visitorId: visitorId.current,
        conversationId: conversationId.current,
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === "conversation") {
            conversationId.current = event.conversationId;
            foundAt = performance.now();
            const searchMs = foundAt - startedAt;
            update((turn) => ({ ...turn, status: "writing", searchMs }));
          } else if (event.type === "delta") {
            update((turn) => ({ ...turn, answer: turn.answer + event.text }));
          } else {
            failure = event.message;
          }
        },
      });
    } catch (error) {
      failure = error instanceof Error ? error.message : "Something went wrong. Please try again.";
      // The old conversation may be gone or full: the next question starts a new one.
      conversationId.current = undefined;
    }

    if (controller.signal.aborted) return;
    const writeMs = performance.now() - foundAt;
    update((turn) =>
      failure ? { ...turn, status: "error", error: failure } : { ...turn, status: "done", writeMs }
    );
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void ask(draft);
  };

  return { turns, latest, busy, suggestions, draft, setDraft, chatRef, logRef, ask, onSubmit };
};
