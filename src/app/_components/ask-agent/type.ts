export type AskAgentProps = {
  /** Starter questions, shown as chips until the visitor asks something. */
  questions: string[];
};

export type UseAskAgentProps = Pick<AskAgentProps, "questions">;

/** `searching`: passages are being looked up. `writing`: the model is answering. */
export type AgentTurnStatus = "searching" | "writing" | "done" | "error";

export type AgentTurn = {
  id: number;
  question: string;
  answer: string;
  status: AgentTurnStatus;
  error?: string;
  /** Both measured in the visitor's browser, so they include the network. */
  searchMs?: number;
  writeMs?: number;
};

export type AnswerTextProps = {
  text: string;
};
