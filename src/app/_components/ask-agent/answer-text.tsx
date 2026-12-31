import type { ReactNode } from "react";
import type { AnswerTextProps } from "./type";

// The small part of markdown a chat answer uses. The blog pipeline renders at
// build time and is far too heavy to send to the browser for this.

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>()]*[^\s<>().,;:!?])/g;
const LINK = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/;

const inline = (text: string): ReactNode[] =>
  text.split(INLINE).map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={index}>{part.slice(1, -1)}</code>;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={index}>{part.slice(2, -2)}</strong>;
    const link = LINK.exec(part);
    const href = link?.[2] ?? (/^https?:\/\//.test(part) ? part : undefined);
    if (href) return <a key={index} href={href} target="_blank" rel="noopener noreferrer">{link?.[1] ?? part}</a>;
    return part;
  });

type Block = { kind: "p" | "ul" | "ol"; lines: string[] };

const toBlocks = (text: string): Block[] => {
  const blocks: Block[] = [];
  let open: Block | undefined;
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      open = undefined;
      continue;
    }
    const bullet = /^\s*[-*+•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const kind = bullet ? "ul" : numbered ? "ol" : "p";
    const content = heading ? `**${(heading[1] ?? "").replaceAll("**", "")}**` : bullet?.[1] ?? numbered?.[1] ?? line;
    if (!open || open.kind !== kind) {
      open = { kind, lines: [] };
      blocks.push(open);
    }
    open.lines.push(content);
  }
  return blocks;
};

export const AnswerText = ({ text }: AnswerTextProps) =>
  toBlocks(text).map(({ kind: Tag, lines }, index) =>
    Tag === "p" ? (
      <p key={index}>{inline(lines.join("\n"))}</p>
    ) : (
      <Tag key={index}>{lines.map((line, lineIndex) => <li key={lineIndex}>{inline(line)}</li>)}</Tag>
    )
  );
