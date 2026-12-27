/**
 * The site is dark only for now. `/cv` (and its editor) keeps the light / dark
 * switch, since a CV is often read or printed on light paper, and so does
 * `/travel`, where some photos sit better on a light ground. The theme provider
 * forces dark everywhere else. Widen this to bring the switch back elsewhere.
 */
const switchablePaths = ["/cv", "/travel", "/me/model"];

export const isThemeSwitchable = (pathname: string) =>
  switchablePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
