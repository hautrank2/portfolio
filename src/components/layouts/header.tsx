"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useEffect, useState } from "react";
import { profileData } from "~/data/site";
import { cn } from "~/lib/utils";
import { isThemeSwitchable } from "~/utils/theme";
import Nav from "./nav";
import { ThemeToggle } from "./theme-toggle";

function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const trackScroll = () => setScrolled(window.scrollY > 24);

    trackScroll();
    window.addEventListener("scroll", trackScroll, { passive: true });
    return () => window.removeEventListener("scroll", trackScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-30 h-16 print:hidden",
        "flex items-center justify-between gap-3 px-4 sm:px-8 lg:px-16",
        "border-b border-border/70 transition-colors duration-300",
        scrolled
          ? "bg-background/85 backdrop-blur-lg"
          : "bg-background"
      )}
    >
      <Link href="/" className="group flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/35 bg-primary/10 font-mono text-xs font-bold text-signal transition-colors group-hover:bg-primary/20">
          HT
        </span>
        <span className="hidden leading-tight sm:block">
          <span className="block text-sm font-semibold">{profileData.name}</span>
          <span className="block text-xs text-muted-foreground">
            @{profileData.handle}
          </span>
        </span>
      </Link>

      {/* `min-w-0` lets the nav shrink and scroll instead of pushing the theme
          toggle off a phone screen. The site is dark only for now, so the
          toggle shows only where `isThemeSwitchable` allows it (`/cv`). */}
      <div className="flex min-w-0 items-center gap-2">
        <Nav />
        {isThemeSwitchable(pathname) && <ThemeToggle />}
      </div>
    </header>
  );
}

export default Header;
