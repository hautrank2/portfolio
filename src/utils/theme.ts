/**
 * The site is dark only for now; `/cv` (and its editor) keeps the light / dark
 * switch, since a CV is often read or printed on light paper. The theme
 * provider forces dark everywhere else, and the header shows the toggle only
 * here. Widen this to bring the switch back elsewhere.
 */
export const isThemeSwitchable = (pathname: string) =>
  pathname === "/cv" || pathname.startsWith("/cv/");
