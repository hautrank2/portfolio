import { cvData } from "~/data/cv";
import { projectData } from "~/data/projects";
import { aiProjectData, handBuiltProjectData, workProjectData } from "~/data/showcase";
import type { ProjectImageModel } from "~/types";

export type RootLinkModel = { label: string; href: string };

export type RootProjectModel = {
  id: string;
  name: string;
  kind: string;
  period: string;
  role: string;
  stack: string[];
  highlights: string[];
  images: ProjectImageModel[];
  links: RootLinkModel[];
};

export const isExternal = (href: string) => /^(https?:|mailto:|tel:)/.test(href);

const link = (label: string, href?: string): RootLinkModel[] => (href ? [{ label, href }] : []);

/** The pictures and links a CV project has elsewhere in the site's data. */
const extras = (name: string): Pick<RootProjectModel, "id" | "images" | "links"> => {
  const work = workProjectData.find((item) => item.name === name);
  if (work) return { id: work.id, images: work.images, links: link("Case study", `/project/${work.id}`) };

  const ai = aiProjectData.find((item) => item.title === name);
  if (ai) {
    return {
      id: ai.id,
      images: ai.images ?? [],
      links: [
        ...(ai.id === "agent-lab" ? link("Case study", `/project/${ai.id}`) : []),
        ...link(ai.websiteLabel ?? "Live site", ai.website),
        ...link("Source", ai.github),
      ],
    };
  }

  // The CV writes "Ops Desk", the project list "OpsDesk".
  const own = projectData.find((item) => item.title === name.replace(/\s/g, ""));
  return {
    id: own?.slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    images: own?.imgUrl ? [{ src: own.imgUrl, alt: `${name} preview` }] : [],
    links: (own?.links ?? []).map((item) => ({ label: `${item.title} source`, href: item.url })),
  };
};

/** Everything on the CV, in its order. */
export const recordProjectData: RootProjectModel[] = cvData.projects.map((project) => ({
  name: project.name,
  kind: project.kind,
  period: project.period,
  role: project.role,
  stack: project.stack,
  highlights: project.highlights,
  ...extras(project.name),
}));

const onCv = new Set(recordProjectData.map((project) => project.id));

/** Smaller things that never made the CV. */
export const smallProjectData: RootProjectModel[] = [
  ...aiProjectData.filter((item) => !onCv.has(item.id)).map((item) => ({
    id: item.id,
    name: item.title,
    kind: item.eyebrow,
    period: "",
    role: "",
    stack: item.stack,
    highlights: [item.description],
    images: item.images ?? [],
    links: [...link("Live site", item.website), ...link("Source", item.github)],
  })),
  ...handBuiltProjectData.filter((item) => !onCv.has(item.slug)).map((item) => ({
    id: item.slug,
    name: item.title,
    kind: "Built without AI",
    period: item.start,
    role: "",
    stack: item.technologies.map((technology) => technology.title),
    highlights: [item.desc],
    images: item.imgUrl ? [{ src: item.imgUrl, alt: `${item.title} preview` }] : [],
    links: item.links
      .filter((entry) => entry.kind !== "api")
      .map((entry) => ({ label: entry.kind === "github" ? "Source" : "Live site", href: entry.url })),
  })),
];

/** How to reach me, one row each. */
export const contactData: { label: string; value: string; href: string }[] = [
  { label: "Email", value: cvData.email, href: `mailto:${cvData.email}` },
  { label: "Phone", value: cvData.phone, href: `tel:${cvData.phone.replace(/\s/g, "")}` },
  ...cvData.links
    .filter((item) => item.label !== "Portfolio" && item.url.trim())
    .map((item) => ({ label: item.label, value: item.url.replace(/^https?:\/\/(www\.)?|\/$/g, ""), href: item.url })),
];
