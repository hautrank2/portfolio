import Link from "next/link";

import { homeVariantData } from "~/data/home";
import { cn } from "~/lib/utils";

type VariantSwitcherProps = {
  /** Slug of the page it sits on, or `"all"` on the index. */
  current: string;
};

/** Floating pill for hopping between the home experiments while comparing them. */
export const VariantSwitcher = ({ current }: VariantSwitcherProps) => {
  const item = "grid h-8 min-w-8 place-items-center rounded-full px-2.5 transition-colors";
  return (
    <nav
      aria-label="Home styles"
      className="fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-border/70 bg-background/85 p-1 font-mono text-xs font-semibold text-foreground shadow-lg shadow-black/10 backdrop-blur-md print:hidden"
    >
      <Link href="/home" aria-current={current === "all" ? "page" : undefined} className={cn(item, current === "all" ? "bg-foreground text-background" : "text-muted-foreground hover:bg-foreground/10 hover:text-foreground")}>
        styles
      </Link>
      <Link href="/" title="The 3D room" className={cn(item, "text-muted-foreground hover:bg-foreground/10 hover:text-foreground")}>
        00
      </Link>
      {homeVariantData.map((variant) => (
        <Link
          key={variant.slug}
          href={`/home/${variant.slug}`}
          title={variant.title}
          aria-current={variant.slug === current ? "page" : undefined}
          className={cn(item, variant.slug === current ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-foreground/10 hover:text-foreground")}
        >
          {variant.slug.padStart(2, "0")}
        </Link>
      ))}
    </nav>
  );
};
