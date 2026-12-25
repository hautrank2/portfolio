import Link from "next/link";
import { ThemeToggle } from "~/components/layouts/theme-toggle";
import { cn } from "~/lib/utils";
import { getTravelNav } from "~/utils/travel";
import { BackLink } from "./back-link";

export type TravelHeaderProps = {
  /** Slug of the place on show. */
  current?: string;
};

/** Stays at the top of every travel page: the way out, the places, the theme. */
export const TravelHeader = ({ current }: TravelHeaderProps) => (
  <header className="sticky top-0 z-40 flex h-(--header) items-center gap-4 border-b bg-background/85 px-(--gutter) text-[0.9375rem] whitespace-nowrap backdrop-blur-md sm:gap-6">
    <BackLink />
    <nav aria-label="Places" className="flex min-w-0 flex-1 gap-5 overflow-x-auto [scrollbar-width:none]">
      {getTravelNav().map(({ slug, place, href }) => (
        <Link
          key={slug}
          href={href}
          aria-current={slug === current ? "true" : undefined}
          className={cn(
            "travel-name rounded-sm py-2 text-lg underline-offset-[0.35em] -outline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
            slug === current ? "underline decoration-primary decoration-3" : "text-muted-foreground",
          )}
        >
          {place}
        </Link>
      ))}
    </nav>
    <ThemeToggle className="shrink-0 border-transparent bg-transparent text-foreground shadow-none" />
  </header>
);
