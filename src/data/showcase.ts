import type { AiProjectModel, ProjectImageModel, WorkShowcaseModel } from "~/types";
import { cvData } from "./cv";
import { projectData } from "./projects";

/*
  The project lists shown on both the home page and `/showcase`. Company work
  comes from the CV, so editing `cv.json` updates both pages.
*/

// A work project missing here gets an icon on its card instead of an image.
const workImages: Record<string, ProjectImageModel[]> = {
  "video-management-system": [
    { src: "/projects/vms/liveview.webp", alt: "VMS live view: nine traffic cameras on one screen with a list of AI events" },
    { src: "/projects/vms/smart-search.webp", alt: "VMS smart search: finding video clips of white cars with a text query" },
    { src: "/projects/vms/camera-map.webp", alt: "VMS map with camera positions and a camera list" },
  ],
  "mes-pod-smart-factory": [{ src: "/projects/mes-pod-smart-factory-preview.png", alt: "MES factory operations: 3D layout and machine status timeline" }],
  "smart-city": [{ src: "/projects/smart-city-1.png", alt: "Smart City overview dashboard with a satellite map and live events" }],
  // Mockups drawn for the portfolio, not screenshots of the real system: keep "mockup" in the alt text.
  "data-lake": [
    { src: "/projects/data-lake/file-management.webp", alt: "Data Lake file management mockup: buckets, files and the schema of the selected file" },
    { src: "/projects/data-lake/connections.webp", alt: "Data Lake connections mockup: sources linked through connections to destinations" },
  ],
  "orion-factory-management": [{ src: "/projects/orion-factory-dashboard.png", alt: "ORION factory dashboard: electricity, water, gas and steam use around a 3D factory model" }],
};

/** `Smart City` -> `smart-city`, the id its `/project/<id>` page uses. */
const toWorkId = (name: string) =>
  name === "Video Management System (VMS)"
    ? "video-management-system"
    : name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Personal projects in the CV have their own entries below; this list is the company work.
export const workProjectData: WorkShowcaseModel[] = cvData.projects
  .filter((project) => project.kind !== "Personal project")
  .map((project) => {
    const id = toWorkId(project.name);
    return { ...project, id, images: workImages[id] ?? [] };
  });

const aiProjects: Omit<AiProjectModel, "stack">[] = [
  {
    id: "agent-lab",
    title: "Agent Studio",
    eyebrow: "RAG & agent studio · Live",
    description:
      "My lab for trying everything about AI agents, and where I build agents for my own use, like the chat assistant on this site. Agents can use knowledge bases and query databases, and I test them on models such as Claude, Qwen and gpt-oss-120b on Groq.",
    website: "https://panda-studio.hautrank2.site/",
    github: "https://github.com/hautrank2/agent-lab",
    // LinkedIn posts, oldest first.
    demos: [
      { title: "Chunking & embeddings", kind: "demo", url: "https://lnkd.in/p/gHyCEYDH" },
      { title: "Document pipeline", kind: "demo", url: "https://lnkd.in/p/gQgpNuCD" },
      { title: "Web page to RAG", kind: "demo", url: "https://lnkd.in/p/gUkgdN6U" },
    ],
    images: [{ src: "/projects/agent-lab/system-architecture.png", alt: "Agent Studio system architecture" }],
    featured: true,
  },
  {
    id: "hau-bench",
    title: "HauBench",
    eyebrow: "Desktop app · Windows & macOS",
    description:
      "A desktop app for projects made of many repositories: run and stop dev servers, read logs, use Git and a terminal, and check ports. Built with Electron and React, with a .NET backend on Azure for Google sign-in and cloud backup.",
    // Its public page, with the downloads for Windows and macOS.
    website: "https://claude.ai/artifact/1baeA2fv576zMiav4LW8Wi",
    websiteLabel: "Product page",
    github: "https://github.com/hautrank2/hau-bench",
  },
  {
    id: "history-atlas",
    title: "History Atlas",
    eyebrow: "Vibe coding with Codex · Live",
    description:
      "A Vietnamese history site about Vietnam, England and China: periods, battles and 300+ historical figures. Built with Codex to test how well AI can make a UI with a clear style.",
    website: "https://studying-history.vercel.app/",
    images: [
      { src: "/projects/history-atlas/journey-map.webp", alt: "History Atlas: the journey of Ho Chi Minh on a map with a timeline" },
      { src: "/projects/history-atlas/vietnam-timeline.png", alt: "History Atlas: map and timeline of the periods of Vietnamese history" },
      { src: "/projects/history-atlas/dien-bien-phu.webp", alt: "History Atlas: the battle of Dien Bien Phu step by step on a terrain map" },
      { src: "/projects/history-atlas/historical-figure.webp", alt: "History Atlas: profile page of Vo Nguyen Giap" },
    ],
  },
  {
    id: "football-team",
    title: "Football Team",
    eyebrow: "AI-assisted project",
    description:
      "A football team project exploring how AI can support the product building process.",
    website: "https://football-team-gules.vercel.app/",
    github: "https://github.com/hautrank2/football-team",
    images: [
      { src: "/projects/football-team/home.webp", alt: "Football Team home page with the team photo" },
      { src: "/projects/football-team/squad.webp", alt: "Football Team squad page with player cards" },
      { src: "/projects/football-team/match.webp", alt: "Football Team match page with top scorers, MVP and players" },
    ],
  },
];

// The stack is only written down in the CV; a project missing there shows no chips.
export const aiProjectData: AiProjectModel[] = aiProjects.map((project) => ({
  ...project,
  stack: cvData.projects.find((item) => item.name === project.title)?.stack ?? [],
}));

/** Learning projects, mostly written by hand rather than with AI. */
export const handBuiltProjectData = projectData.filter((project) => project.learning);
