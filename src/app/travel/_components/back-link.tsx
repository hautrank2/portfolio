"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

const isTravel = (url: string | null) => url !== null && /^\/travel(\/|$)/.test(new URL(url).pathname);

/**
 * Leaves the gallery for the page the visitor came from, where they left it, however
 * many places and photos they opened in between. The portfolio's home page otherwise.
 */
const goBack = (event: React.MouseEvent) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  // Older browsers do not have it; there the link simply goes home.
  const history = "navigation" in window ? window.navigation : undefined;
  const here = history?.currentEntry?.index ?? 0;
  const origin = history?.entries().slice(0, here).findLast((entry) => !isTravel(entry.url));
  if (!origin) return;
  event.preventDefault();
  window.history.go(origin.index - here);
};

export const BackLink = () => (
  <Link
    href="/"
    onClick={goBack}
    className="group -ml-2 flex h-11 shrink-0 items-center gap-2 rounded-sm px-2 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
  >
    <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-1" />
    Back
  </Link>
);
