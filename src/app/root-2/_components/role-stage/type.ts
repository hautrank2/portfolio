import type { ProjectImageModel } from "~/types";

export type RoleId = "design" | "build" | "agents";

export type RoleProjectModel = {
  id: string;
  name: string;
  note: string;
  stack: string[];
  image?: ProjectImageModel;
  href: string;
};

export type RoleModel = {
  id: RoleId;
  /** The one word set across the panel. */
  word: string;
  title: string;
  statement: string;
  projects: RoleProjectModel[];
};

export type RoleStageProps = {
  roles: RoleModel[];
};

export type UseRoleStageProps = Pick<RoleStageProps, "roles">;
