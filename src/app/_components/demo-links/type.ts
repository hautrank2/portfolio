import type { ProjectLinkModel } from "~/types";

export type DemoLinksProps = {
  /** Names the popup for screen readers. */
  projectTitle: string;
  demos: ProjectLinkModel[];
};
