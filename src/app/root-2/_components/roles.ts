import { aiProjectData, workProjectData } from "~/data/showcase";

import type { RoleModel, RoleProjectModel } from "./role-stage/type";

/** A company project, by its `/project/<id>` id. Dropped if the CV loses it. */
const work = (id: string, note: string): RoleProjectModel[] => {
  const project = workProjectData.find((item) => item.id === id);
  if (!project) return [];
  return [{ id, note, name: project.name, stack: project.stack, image: project.images[0], href: `/project/${id}` }];
};

/** A personal project. Only Agent Studio has a page here; the others open their own site. */
const personal = (id: string, note: string): RoleProjectModel[] => {
  const project = aiProjectData.find((item) => item.id === id);
  if (!project) return [];
  const href = id === "agent-lab" ? `/project/${id}` : (project.website ?? project.github);
  return href ? [{ id, note, name: project.title, stack: project.stack, image: project.images?.[0], href }] : [];
};

export const roleData: RoleModel[] = [
  {
    id: "design",
    word: "Design",
    title: "UI/UX designer",
    statement: "I take a product from user flow to final screen in Figma, then build those screens myself.",
    projects: [
      ...work("orion-factory-management", "Flows, screens and a live factory dashboard. It earned a certificate of merit."),
      ...work("smart-city", "I set the theme and picked the UI libraries. Later products took them as the standard."),
      ...work("data-lake", "A data catalog, and one shared table used across the whole app."),
    ],
  },
  {
    id: "build",
    word: "Build",
    title: "Full-stack developer",
    statement: "I work on both ends: React and Angular in front, FastAPI and .NET behind.",
    projects: [
      ...work("video-management-system", "A camera player that stays close to live, and the API that feeds it."),
      ...work("mes-pod-smart-factory", "The database design, the API and a 3D view of robots on the floor."),
      ...personal("hau-bench", "A desktop app that runs projects made of many repositories."),
    ],
  },
  {
    id: "agents",
    word: "Agents",
    title: "AI builder",
    statement: "I build agents that read documents, use tools and show where each answer came from.",
    projects: [
      ...personal("agent-lab", "Upload documents, build a knowledge base, get answers with sources."),
      ...personal("history-atlas", "Made with Codex, to see how far AI can carry a strong visual style."),
    ],
  },
];
