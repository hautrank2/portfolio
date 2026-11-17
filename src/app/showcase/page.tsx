import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import React from "react";
import PageHeader from "~/components/layouts/page-header";
import { Button } from "~/components/ui/button";
import { projectData } from "~/data/projects";
import ProjectCard3D from "./_components/ProjectCard3D";

export const metadata: Metadata = {
  title: "showcase",
  description:
    "Every side project I have built and shipped, with links to the live site and the source.",
};

export default function ShowcasePage() {
  return (
    <div className="pb-24">
      <PageHeader
        kicker="Showcase"
        title="Things I have built"
        description="Side projects I picked up to learn something new, then took all the way to a deployed URL. Every one of them has its source open."
      />

      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 lg:px-16">
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-border pb-4">
          <h2 className="text-lg font-bold tracking-tight">Project index</h2>
          <span className="rounded-md border border-primary/25 bg-primary/8 px-2.5 py-1 font-mono text-xs text-signal">
            {String(projectData.length).padStart(2, "0")} / PROJECTS
          </span>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {projectData.map((project) => (
            <ProjectCard3D key={project.slug} project={project} />
          ))}
        </div>

        <Button asChild variant="ghost" className="group mt-12 rounded-full">
          <Link href="/">
            <ArrowLeft
              size={16}
              className="transition-transform group-hover:-translate-x-1"
            />
            Back to home
          </Link>
        </Button>
      </div>
    </div>
  );
}
