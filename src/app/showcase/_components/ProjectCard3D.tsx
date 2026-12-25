import { ArrowRight, CirclePlay, Server, SquareArrowOutUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import React from "react";
import { TechIcon } from "~/app/about/_components/tech-icon";
import { Github } from "~/components/icons/github";
import { CardBody, CardContainer, CardItem } from "~/components/ui/3d-card";
import { ImageGroup, PreviewImage } from "~/components/ui/image-preview";
import { Typography } from "~/components/ui/typography";
import { cn } from "~/lib/utils";
import type { ProjectImageModel, ProjectLinkKindEnum, ProjectLinkModel } from "~/types";

const linkIcons = {
  website: SquareArrowOutUpRight,
  github: Github,
  api: Server,
  demo: CirclePlay,
} satisfies Record<ProjectLinkKindEnum, React.ElementType>;

/** Technology chips on a card; the rest are counted in a "+N" chip. */
const maxTechnologies = 3;

/** "Weather forecast" -> "WF", used by the no-screenshot placeholder. */
const initials = (title: string) =>
  title
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("");

/** What every project group is mapped to before it reaches a card. */
export type ShowcaseProject = {
  id: string;
  title: string;
  /** Small line above the title: the kind of work, its period or status. */
  eyebrow: string;
  role?: string;
  desc: string;
  technologies: string[];
  /** The first image is the cover; the rest are thumbnails over it. */
  images: ProjectImageModel[];
  links: ProjectLinkModel[];
  /** Case study on this site, for projects that have one. */
  detailHref?: string;
};

export type ProjectCard3DProps = {
  project: ShowcaseProject;
  className?: string;
};

/**
 * A project card that tilts under the cursor, with each row lifted to its own
 * depth so the layers separate as it turns.
 *
 * `translateZ` values are deliberately ordered image > title > text > links:
 * the parallax reads as depth only if the amounts differ, and the screenshot is
 * what should feel closest.
 */
const ProjectCard3D = ({ project, className }: ProjectCard3DProps) => {
  const [cover, ...more] = project.images;
  const technologies = project.technologies.slice(0, maxTechnologies);
  const hiddenTechnologies = project.technologies.slice(maxTechnologies);
  return (
    // Outside CardContainer: React events bubble through the viewer's portal,
    // so inside it the card would keep tilting under an open image.
    <ImageGroup>
      <CardContainer
        /* The registry default is `py-20`, which would put 80px of dead space
           around every card in a grid. */
        containerClassName="py-0 h-full items-stretch"
        className="h-full w-full"
      >
        <CardBody
          className={cn(
            "surface group/card flex h-full w-full flex-col rounded-xl border border-border/75 p-2",
            "transition-colors hover:border-primary/60 focus-within:border-primary/60",
            className
          )}
        >
          {/* `overflow-hidden` đặt ở ĐÂY chứ không phải trên CardBody: overflow
              khác `visible` ép `transform-style` về `flat`, gắn lên CardBody là
              giết luôn hiệu ứng tách lớp của cả thẻ. Item này không có con 3D
              nào nên bị ép flat cũng không sao. */}
          <CardItem
            translateZ={60}
            className="relative aspect-[2/1] w-full overflow-hidden rounded-lg border border-border/60 bg-muted"
          >
            {cover ? (
              <>
                <PreviewImage src={cover.src} alt={cover.alt} className="h-full">
                  <Image
                    src={cover.src}
                    alt={cover.alt}
                    fill
                    sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
                    className="object-cover object-left-top"
                  />
                </PreviewImage>
                {more.length > 0 && (
                  <div className="absolute bottom-2 right-2 flex gap-1">
                    {more.map((image) => (
                      // The zoom badge is as large as the thumbnail, so it is hidden here.
                      <PreviewImage
                        key={image.src}
                        src={image.src}
                        alt={image.alt}
                        className="aspect-video w-10 overflow-hidden rounded border border-border bg-muted shadow-md [&>span]:hidden"
                      >
                        <Image src={image.src} alt="" fill sizes="40px" className="object-cover object-left-top" />
                      </PreviewImage>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="grid h-full place-items-center bg-gradient-to-br from-primary/25 via-primary/5 to-transparent">
                <span className="text-3xl font-extrabold uppercase tracking-tight text-foreground/25">
                  {initials(project.title)}
                </span>
              </div>
            )}
          </CardItem>

          <CardItem translateZ={40} className="mt-3 w-full px-2">
            <p className="font-mono text-[11px] text-signal">{project.eyebrow}</p>
            <Typography variant="h3" className="mt-0.5 text-base font-bold">
              {project.title}
            </Typography>
            {project.role && (
              <p title={project.role} className="truncate text-xs font-medium text-foreground/80">
                {project.role}
              </p>
            )}
          </CardItem>

          <CardItem translateZ={30} className="mt-1.5 w-full px-2">
            <Typography
              variant="p"
              title={project.desc}
              className="line-clamp-2 text-[13px] leading-5 text-muted-foreground"
            >
              {project.desc}
            </Typography>
          </CardItem>

          <CardItem translateZ={20} className="mt-2.5 flex w-full flex-wrap gap-1 px-2 pb-3">
            {technologies.map((tech) => (
              <span
                key={tech}
                className="flex items-center gap-1 rounded-full border border-border/60 bg-background px-2 py-0.5 text-[11px]"
              >
                <TechIcon name={tech} size={12} />
                {tech}
              </span>
            ))}
            {hiddenTechnologies.length > 0 && (
              <span
                title={hiddenTechnologies.join(", ")}
                className="rounded-full border border-border/60 bg-background px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                +{hiddenTechnologies.length}
              </span>
            )}
          </CardItem>

          {/* `mt-auto` pins the links to the bottom so cards of different text
              lengths still line their footers up across the grid. */}
          <CardItem
            translateZ={10}
            className="mt-auto flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/60 px-2 pb-1 pt-2"
          >
            {project.detailHref && (
              <Link
                href={project.detailHref}
                className="flex items-center gap-1 text-xs font-semibold text-signal transition-colors hover:text-foreground"
              >
                Details
                <ArrowRight size={13} />
              </Link>
            )}
            {project.links.map((link) => {
              const Icon = linkIcons[link.kind];
              return (
                <Link
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={link.title}
                  className="flex items-center gap-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-signal"
                >
                  <Icon size={13} />
                  {/* Demo titles are too long for a small card: icon only, named by the tooltip. */}
                  <span className={cn(link.kind === "demo" && "sr-only")}>{link.title}</span>
                </Link>
              );
            })}
          </CardItem>
        </CardBody>
      </CardContainer>
    </ImageGroup>
  );
};

export default ProjectCard3D;
