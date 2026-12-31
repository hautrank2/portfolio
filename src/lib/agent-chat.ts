import axios from "axios";
import { agentEmbedData } from "~/data/agent";

// Browser → Agent Studio's public embed API, the same one the floating widget
// calls. It has its own file because the answer is a stream of server-sent
// events, which `~/lib/http-client` has no use for. Import it on demand: the
// home page must not ship axios to visitors who never ask anything.

/** Covers the whole answer, not just the first byte. */
const ANSWER_TIMEOUT_MS = 60_000;
const FALLBACK_ERROR = "The assistant could not answer right now. Please try again.";

export type AgentChatEvent =
  /** The passages were found and the model is about to write. */
  | { type: "conversation"; conversationId: string }
  | { type: "delta"; text: string }
  | { type: "error"; message: string };

type AskAgentOptions = {
  question: string;
  visitorId: string;
  /** Left out for the first question; the `conversation` event returns the id. */
  conversationId?: string;
  signal: AbortSignal;
  onEvent: (event: AgentChatEvent) => void;
};

const readText = (payload: unknown, key: string): string | undefined => {
  if (typeof payload !== "object" || payload === null || !(key in payload)) return undefined;
  const value = (payload as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** One `event: …` / `data: …` block. Events this page does not use are `null`. */
const parseEvent = (block: string): AgentChatEvent | null => {
  let name = "";
  let data = "";
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) name = line.slice(6).trim();
    else if (line.startsWith("data:")) data += line.slice(5).trim();
  }
  const payload = parseJson(data);

  if (name === "conversation") {
    const conversationId = readText(payload, "conversation_id");
    return conversationId ? { type: "conversation", conversationId } : null;
  }
  if (name === "delta") {
    const text = readText(payload, "text");
    return text ? { type: "delta", text } : null;
  }
  if (name === "error") {
    return { type: "error", message: readText(payload, "detail") ?? FALLBACK_ERROR };
  }
  return null;
};

/** The API explains a refusal (rate limit, chat too long) in `detail`. */
const toMessage = async (error: unknown): Promise<string> => {
  if (!axios.isAxiosError(error) || !error.response) return "Could not reach the assistant. Please try again.";
  // With `responseType: "stream"` the error body is a stream too.
  const body: unknown = error.response.data;
  const payload = body instanceof ReadableStream ? parseJson(await new Response(body).text()) : body;
  return readText(payload, "detail") ?? FALLBACK_ERROR;
};

/** Sends one question and reports the answer as it is written. Rejects with a message fit to show. */
export const askAgent = async ({
  question,
  visitorId,
  conversationId,
  signal,
  onEvent,
}: AskAgentOptions): Promise<void> => {
  if (!agentEmbedData) throw new Error(FALLBACK_ERROR);

  try {
    const { data } = await axios.post<ReadableStream<Uint8Array<ArrayBuffer>>>(
      `${agentEmbedData.baseUrl}/messages`,
      { visitor_id: visitorId, conversation_id: conversationId, content: question },
      {
        // XHR cannot hand over a body while it is still arriving.
        adapter: "fetch",
        responseType: "stream",
        headers: { Accept: "text/event-stream" },
        timeout: ANSWER_TIMEOUT_MS,
        signal,
      }
    );

    const reader = data.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      const blocks = (buffer + value).split("\n\n");
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        const event = parseEvent(block);
        if (event) onEvent(event);
      }
    }
  } catch (error) {
    throw new Error(await toMessage(error));
  }
};
