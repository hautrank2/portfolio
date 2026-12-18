import { buildAgentProfile } from "~/utils/agent-profile";

/**
 * Plain-markdown profile for the chatbot's knowledge base in agent-lab.
 * Built once per deploy like `/cv/pdf`: the data only changes on a commit.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(buildAgentProfile(), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      // Meant for agent-lab, not for search results.
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
