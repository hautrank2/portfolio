import { type PointerEvent, useState } from "react";

import type { RoleId, UseRoleStageProps } from "./type";

export const useRoleStage = ({ roles }: UseRoleStageProps) => {
  const [active, setActive] = useState<RoleId | undefined>(roles[0]?.id);

  /** A mouse opens a panel by entering it; a finger has to tap its name. */
  const enter = (event: PointerEvent, id: RoleId) => {
    if (event.pointerType === "mouse" && window.matchMedia("(min-width: 1024px)").matches) setActive(id);
  };

  return { active, setActive, enter };
};
