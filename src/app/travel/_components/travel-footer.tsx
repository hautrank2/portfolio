import Link from "next/link";
import { cn } from "~/lib/utils";

export type TravelFooterProps = {
  className?: string;
};

export const TravelFooter = ({ className }: TravelFooterProps) => (
  <footer
    className={cn(
      "flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 px-(--gutter) py-8 text-sm text-muted-foreground",
      className,
    )}
  >
    <p>Hậu Trần&apos;s travel photos</p>
    <p className="flex flex-wrap gap-x-6 gap-y-2">
      <Link href="/travel/destinations" className="underline underline-offset-4 hover:text-foreground">
        Every place on a map
      </Link>
      <Link href="/" className="underline underline-offset-4 hover:text-foreground">
        Back to the portfolio
      </Link>
    </p>
  </footer>
);
