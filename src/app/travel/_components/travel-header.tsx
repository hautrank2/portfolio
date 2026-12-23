import Link from "next/link";
import { ThemeToggle } from "~/components/layouts/theme-toggle";
import { cn } from "~/lib/utils";

const links = [
  { title: "Photos", href: "/travel" },
  { title: "Destinations", href: "/travel/destinations" },
];

export type TravelHeaderProps = {
  /** Path of the page it sits on. */
  current: string;
  className?: string;
};

export const TravelHeader = ({ current, className }: TravelHeaderProps) => (
  <header
    className={cn(
      "flex h-14 shrink-0 items-center gap-4 px-(--gutter) whitespace-nowrap text-[0.9375rem] lg:h-20",
      className,
    )}
  >
    <Link href="/" className="travel-name text-lg">
      Hậu Trần
    </Link>
    <nav aria-label="Travel" className="flex gap-3.5">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={current === link.href ? "page" : undefined}
          className={cn(
            "py-2 underline-offset-[0.4em] hover:text-foreground",
            current === link.href
              ? "text-foreground underline decoration-primary decoration-2"
              : "text-muted-foreground",
          )}
        >
          {link.title}
        </Link>
      ))}
    </nav>
    <ThemeToggle className="border-transparent bg-transparent text-foreground shadow-none max-lg:ml-auto" />
  </header>
);
