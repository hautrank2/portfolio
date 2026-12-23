import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import React from "react";
import PageHeader from "~/components/layouts/page-header";
import { Button } from "~/components/ui/button";
import { cvData } from "~/data/cv";
import { projectData } from "~/data/projects";
import { aiProjectData, handBuiltProjectData, workProjectData } from "~/data/showcase";
import type { ProjectModel } from "~/types";
import ProjectCard3D, { type ShowcaseProject } from "./_components/ProjectCard3D";

export const metadata: Metadata = {
  title: "showcase",
  description:
    "Company products, personal projects built with AI and earlier hand-coded projects by Hau Tran.",
};

const fromProject = (project: ProjectModel, eyebrow: string): ShowcaseProject => ({
  id: project.slug,
  title: project.title,
  eyebrow,
  desc: project.desc,
  technologies: project.technologies.map((tech) => tech.title),
  images: project.imgUrl ? [{ src: project.imgUrl, alt: `${project.title} screenshot` }] : [],
  links: project.links,
});

const groups: { id: string; title: string; description: string; projects: ShowcaseProject[] }[] = [
  {
    id: "company",
    title: "Company projects",
    description: "Products and platforms I helped design and build at VNTT.",
    projects: workProjectData.map((project) => ({
      id: project.id,
      title: project.name,
      eyebrow: project.period,
      role: project.role,
      desc: project.highlights[0] ?? "",
      technologies: project.stack,
      images: project.images,
      links: project.url ? [{ title: "Website", kind: "website", url: project.url }] : [],
      detailHref: `/project/${project.id}`,
    })),
  },
  {
    id: "personal",
    title: "Personal projects",
    description: "Building with AI and learning to build agents.",
    projects: [
      ...aiProjectData.map((project): ShowcaseProject => ({
        id: project.id,
        title: project.title,
        eyebrow: project.eyebrow,
        desc: project.description,
        // The stack is only written down in the CV; a project missing there shows no chips.
        technologies: cvData.projects.find((item) => item.name === project.title)?.stack ?? [],
        images: project.images ?? [],
        links: [
          { title: "Website", kind: "website", url: project.website },
          ...(project.github ? [{ title: "GitHub", kind: "github" as const, url: project.github }] : []),
          ...(project.demos ?? []).map((demo) => ({ ...demo, title: `Demo: ${demo.title}` })),
        ],
        // The only personal project with a case study page.
        detailHref: project.id === "agent-lab" ? `/project/${project.id}` : undefined,
      })),
      ...projectData
        .filter((project) => !project.learning)
        .map((project) => fromProject(project, "Personal site")),
    ],
  },
  {
    id: "hand-built",
    title: "Built without AI",
    description: "Projects from my earlier hands-on coding journey.",
    projects: handBuiltProjectData.map((project) => fromProject(project, "Independent project")),
  },
];

export default function ShowcasePage() {
  return (
    <div className="pb-24">
      <PageHeader
        kicker="Showcase"
        title="Things I have built"
        description="Products I work on at VNTT, projects I build with AI, and the ones I coded by hand to learn. Select an image to see it full size."
      />

      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 lg:px-16">
        <div className="space-y-16">
          {groups.map((group) => (
            <section key={group.id} aria-labelledby={group.id}>
              <div className="mb-6 flex items-end justify-between gap-4 border-b border-border pb-4">
                <div>
                  <h2 id={group.id} className="text-xl font-bold tracking-tight">
                    {group.title}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
                </div>
                <span className="shrink-0 rounded-md border border-primary/25 bg-primary/8 px-2.5 py-1 font-mono text-xs text-signal">
                  {String(group.projects.length).padStart(2, "0")} / PROJECTS
                </span>
              </div>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {group.projects.map((project) => (
                  <ProjectCard3D key={project.id} project={project} />
                ))}
              </div>
            </section>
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
