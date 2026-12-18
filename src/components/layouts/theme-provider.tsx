"use client";

import { usePathname } from "next/navigation";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { isThemeSwitchable } from "~/utils/theme";

export type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider>;

/**
 * Thin pass-through so the root layout stays a Server Component — next-themes'
 * provider is client-only and would otherwise drag `layout.tsx` across the
 * boundary with it. It also forces dark outside the routes that keep the
 * theme switch, so a visitor's stored "light" cannot leave them stuck there.
 */
const ThemeProvider = ({ children, ...props }: ThemeProviderProps) => {
  const pathname = usePathname();
  const forcedTheme = isThemeSwitchable(pathname) ? undefined : "dark";
  return (
    <NextThemesProvider forcedTheme={forcedTheme} {...props}>
      {children}
    </NextThemesProvider>
  );
};

export { ThemeProvider };
