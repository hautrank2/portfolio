import type { Metadata } from "next";

import { cvData } from "~/data/cv";

import { BackstageHero } from "./_components/backstage-hero";
import { StageLayer } from "./_components/backstage-hero/stage-layer";
import { Closing } from "./_components/closing";
import { FullRecord } from "./_components/full-record";
import { RoleStage } from "./_components/role-stage";
import { roleData } from "./_components/roles";
import styles from "./root.module.css";

export const metadata: Metadata = {
  title: "root-2",
  description: `${cvData.name}, ${cvData.title}. The part people see, and everything behind it.`,
  // A draft of the next home page; kept out of search until it replaces `/`.
  robots: { index: false, follow: false },
};

export default function BackstagePage() {
  return (
    <div className={styles.page}>
      <BackstageHero front={<StageLayer side="front" />} back={<StageLayer side="back" />} />
      <RoleStage roles={roleData} />
      <FullRecord />
      <Closing />
    </div>
  );
}
