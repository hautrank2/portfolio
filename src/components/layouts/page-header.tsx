import React from "react";
import { Typography } from "~/components/ui/typography";
import { CircuitPattern } from "./circuit-pattern";

type PageHeaderPropsType = {
  kicker: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
};

function PageHeader({
  kicker,
  title,
  description,
  children,
}: PageHeaderPropsType) {
  return (
    <section className="site-banner relative isolate overflow-hidden border-b border-border/70">
      <div
        aria-hidden
        className="bg-grid pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_85%)]"
      />
      <CircuitPattern className="circuit-pattern pointer-events-none absolute -top-12 right-0 -z-10 h-[140%] w-3/4 opacity-45 sm:w-1/2" />
      <div className="relative mx-auto w-full max-w-6xl px-4 py-16 sm:px-8 lg:px-16 lg:py-24">
        <p className="flex items-center gap-3 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-signal">
          {kicker}
          <span aria-hidden className="h-px w-10 bg-primary/40" />
        </p>
        <Typography
          variant="h1"
          className="text-gradient mt-4 max-w-4xl text-4xl font-extrabold leading-none tracking-[-0.055em] sm:text-6xl lg:text-7xl"
        >
          {title}
        </Typography>
        {description && (
          <Typography
            variant="p"
            className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg"
          >
            {description}
          </Typography>
        )}
        {children}
      </div>
    </section>
  );
}

export default PageHeader;
