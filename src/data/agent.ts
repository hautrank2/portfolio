const widgetUrl = process.env.NEXT_PUBLIC_AGENT_WIDGET_URL;
const widgetKey = process.env.NEXT_PUBLIC_AGENT_WIDGET_KEY;

/**
 * Where the "Ask my agent" section on the home page sends its questions: the
 * same public embed key as the floating widget, on the API that serves the
 * widget script. `null` when either variable is missing, and the section is
 * then left out of the page.
 */
export const agentEmbedData =
  widgetUrl && widgetKey && URL.canParse(widgetUrl)
    ? {
        baseUrl: `${new URL(widgetUrl).origin}/api/public/embeds/${encodeURIComponent(widgetKey)}`,
      }
    : null;

/** Starter questions. Each one is answered by a fact in `/ai/profile.md`. */
export const agentQuestionData = [
  "What has Hau built with AI agents?",
  "How does Hau's camera player stay close to live?",
  "What backend work has Hau done?",
  "What kind of team is Hau looking for?",
];
