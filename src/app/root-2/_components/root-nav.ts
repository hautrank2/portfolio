import { navData } from "~/data/site";
import type { NavItemModel } from "~/types";

/** The site's nav as this page shows it: no link to itself, and About first. */
export const rootNavData: NavItemModel[] = [
  { title: "About", href: "/about" },
  ...navData.filter((item) => item.href !== "/" && item.href !== "/about"),
];
