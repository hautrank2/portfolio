"use client";

import {
  ArrowUp,
  ArrowUpRight,
  FileText,
  MessageCircleQuestion,
  PenLine,
  Search,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { AnswerText } from "./answer-text";
import styles from "./ask-agent.module.css";
import { useAskAgent } from "./hook";
import type { AskAgentProps } from "./type";

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** Live chat with the assistant, beside the steps each question goes through. */
export const AskAgent = (props: AskAgentProps) => {
  const {
    turns,
    latest,
    busy,
    suggestions,
    draft,
    setDraft,
    chatRef,
    logRef,
    ask,
    onSubmit,
  } = useAskAgent(props);

  const steps = [
    {
      icon: MessageCircleQuestion,
      title: "You ask",
      text: "Your question goes to Agent Studio, the RAG app I built.",
      active: false,
      done: Boolean(latest),
    },
    {
      icon: Search,
      title: "It searches",
      text: "The question becomes an embedding, then the closest passages from my CV, projects and blog are picked.",
      active: latest?.status === "searching",
      done: latest?.searchMs !== undefined,
      time: latest?.searchMs,
    },
    {
      icon: PenLine,
      title: "It answers",
      text: "An LLM writes the answer from those passages and streams it back word by word.",
      active: latest?.status === "writing",
      done: latest?.status === "done",
      time: latest?.writeMs,
    },
  ];

  return (
    <div className={styles.layout}>
      <div ref={chatRef} className={styles.chat}>
        <header className={styles.head}>
          <span className={styles.avatar}>
            <Image
              src="/showcase/liquid-panda-coding-v2.webp"
              alt=""
              width={96}
              height={96}
            />
          </span>
          <div>
            <h3>Hau&apos;s assistant</h3>
            <p>An agent I built, answering about my work</p>
          </div>
        </header>

        <div className={styles.body}>
          <div
            ref={logRef}
            className={styles.log}
            role="log"
            aria-label="Conversation"
            aria-busy={busy}
            tabIndex={0}
          >
            <div className={styles.answer}>
              <p>
                Hi! Ask me about Hau&apos;s projects, tech stack or experience.
                You can write in English or Vietnamese.
              </p>
            </div>
            {turns.map((turn) => (
              <div key={turn.id} className={styles.turn}>
                <p className={styles.question}>{turn.question}</p>
                {turn.answer && (
                  <div className={styles.answer}>
                    <AnswerText text={turn.answer} />
                  </div>
                )}
                {!turn.answer && !turn.error && (
                  <p className={styles.waiting}>
                    <span aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    {turn.status === "searching"
                      ? "Searching my notes"
                      : "Writing"}
                  </p>
                )}
                {turn.error && (
                  <p className={styles.error} role="alert">
                    {turn.error}
                  </p>
                )}
              </div>
            ))}
          </div>

          {suggestions.length > 0 && (
            <ul className={styles.chips} aria-label="Suggested questions">
              {suggestions.map((question) => (
                <li key={question}>
                  <button
                    type="button"
                    className={styles.chip}
                    onClick={() => void ask(question)}
                  >
                    {question}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form className={styles.form} onSubmit={onSubmit}>
          <Input
            className={styles.input}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            // The API refuses anything longer.
            maxLength={1000}
            placeholder="Ask about my work"
            aria-label="Your question"
            autoComplete="off"
          />
          <Button
            type="submit"
            size="icon"
            className={styles.send}
            disabled={busy || !draft.trim()}
            aria-label="Send question"
          >
            <ArrowUp aria-hidden />
          </Button>
        </form>
        <p className={styles.note}>
          AI answers can be wrong. Questions are saved in Agent Studio, so
          please leave out private details.
        </p>
      </div>

      <div className={styles.how}>
        <h3>What happens when you ask</h3>
        <ol className={styles.steps}>
          {steps.map(({ icon: Icon, title, text, active, done, time }) => (
            <li
              key={title}
              data-active={active || undefined}
              data-done={done || undefined}
            >
              <span className={styles.stepIcon}>
                <Icon size={17} aria-hidden />
              </span>
              <div>
                <p className={styles.stepTitle}>
                  {title}
                  {time !== undefined && <span>{seconds(time)}</span>}
                </p>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};
