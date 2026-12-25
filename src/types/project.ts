import type { CvProjectModel } from "./cv";

/** The kinds of link a project card can show. */
export type ProjectLinkKindEnum = "website" | "github" | "api" | "demo";

export type ProjectLinkModel = {
  title: string;
  url: string;
  kind: ProjectLinkKindEnum;
};

export type ProjectTechnologyModel = {
  title: string;
  logoUrl: string;
};

export type ProjectModel = {
  slug: string;
  title: string;
  desc: string;
  /** Optional — cards fall back to a gradient placeholder when there is no shot yet. */
  imgUrl?: string;
  featured: boolean;
  /**
   * Built to learn and practise a technology, mostly written by hand rather
   * than with AI. Flagged on the card so it is not read as client work.
   */
  learning?: boolean;
  /** Month work started, `YYYY-MM`. */
  start: string;
  /** Month work stopped, `YYYY-MM`. Omit while the project is still ongoing. */
  end?: string;
  technologies: ProjectTechnologyModel[];
  links: ProjectLinkModel[];
};

export type ProjectImageModel = { src: string; alt: string };

/** A personal project built with AI. */
export type AiProjectModel = {
  id: string;
  title: string;
  eyebrow: string;
  description: string;
  /** Leave out for a project with nothing to open in the browser. */
  website?: string;
  /** Set when `website` is a page about the project, not the running app. */
  websiteLabel?: string;
  github?: string;
  stack: string[];
  /** Posts that show one part of the project at work. */
  demos?: ProjectLinkModel[];
  /** The first image is the cover. */
  images?: ProjectImageModel[];
  featured?: boolean;
};

/** Company work: the CV entry plus what a card needs. */
export type WorkShowcaseModel = CvProjectModel & {
  /** Slug of its `/project/<id>` page. */
  id: string;
  images: ProjectImageModel[];
};
