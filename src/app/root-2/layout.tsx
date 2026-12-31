import type { ReactNode } from "react";

import { RootSwitcher } from "./_components/root-switcher";
import { buildFont, designFont, stageFont } from "./fonts";

export default function RootDraftsLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${stageFont.variable} ${designFont.variable} ${buildFont.variable}`}>
      {children}
      <RootSwitcher />
    </div>
  );
}
