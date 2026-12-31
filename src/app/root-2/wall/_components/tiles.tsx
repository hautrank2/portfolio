import type { ReactNode } from "react";

import { cvData } from "~/data/cv";

import { contactData, recordProjectData, type RootLinkModel, type RootProjectModel, smallProjectData } from "../../_components/record";
import { SmartLink } from "../../_components/smart-link";
import styles from "./tiles.module.css";
import type { WallTile } from "./video-wall/type";

const Links = ({ links }: { links: RootLinkModel[] }) =>
  links.length > 0 && (
    <p className={styles.links}>{links.map((item) => <SmartLink key={item.href} href={item.href}>{item.label}</SmartLink>)}</p>
  );

const List = ({ items }: { items: string[] }) => <ul className={styles.list}>{items.map((item) => <li key={item}>{item}</li>)}</ul>;

const Meta = ({ items }: { items: string[] }) => <p className={styles.meta}>{items.filter(Boolean).map((item) => <span key={item}>{item}</span>)}</p>;

/** Where each project hangs on the desktop wall. The wide ones get four columns. */
const projectAreas: Record<string, { area: string; wide?: boolean }> = {
  "video-management-system": { area: "vms", wide: true },
  "mes-pod-smart-factory": { area: "mes", wide: true },
  "smart-city": { area: "city", wide: true },
  "orion-factory-management": { area: "orion", wide: true },
  "data-lake": { area: "lake" },
  "agent-lab": { area: "agent", wide: true },
  "hau-bench": { area: "bench" },
  "history-atlas": { area: "atlas" },
  "ops-desk-client": { area: "ops" },
};

const projectDetail = (project: RootProjectModel): ReactNode => (
  <>
    <Meta items={[project.kind, project.period, project.role]} />
    <List items={project.highlights} />
    {project.stack.length > 0 && <p className={styles.stack}>{project.stack.join(", ")}</p>}
    <Links links={project.links} />
  </>
);

const [education] = cvData.education;
const [job] = cvData.experiences;

/** 32 tiles, as many as the live streams the VMS player shows at once. */
export const wallTileData: WallTile[] = [
  {
    id: "me",
    area: "me",
    tone: "portrait",
    wide: true,
    label: "On duty",
    summary: cvData.name,
    images: [{ src: "/img/root-test/hau-hero-v2.png", alt: cvData.name }],
    title: cvData.name,
    detail: (
      <>
        <Meta items={[...cvData.title.split(" | "), cvData.location, `Born ${cvData.birthday}`]} />
        <p className={styles.text}>{cvData.objective[0]}</p>
        <Links links={[...contactData.map((item) => ({ label: item.value, href: item.href })), { label: "Printable CV", href: "/cv" }]} />
      </>
    ),
  },
  {
    id: "aim",
    area: "aim",
    tone: "panel",
    wide: true,
    label: "About",
    summary: "I like turning unclear requirements into a clear product plan.",
    images: [],
    title: "Unclear requirements in, clear plan out",
    detail: cvData.objective.map((paragraph) => <p key={paragraph} className={styles.text}>{paragraph}</p>),
  },
  ...(job ? [{
    id: "job",
    area: "job",
    tone: "paper",
    wide: true,
    label: `Experience, ${job.period}`,
    summary: `${job.role} at ${job.company.split(" - ")[0]}`,
    images: [],
    title: job.role,
    detail: <><Meta items={[job.company, job.period, job.note]} /><List items={job.highlights} /></>,
  } satisfies WallTile] : []),
  ...recordProjectData.map((project): WallTile => ({
    id: project.id,
    area: projectAreas[project.id]?.area ?? "auto",
    wide: projectAreas[project.id]?.wide,
    tone: project.images.length > 0 ? "image" : "panel",
    label: project.name,
    summary: project.images.length > 0 ? undefined : project.stack.slice(0, 2).join(", "),
    images: project.images,
    title: project.name,
    detail: projectDetail(project),
  })),
  ...cvData.skills.map((group, index): WallTile => ({
    id: `skill-${group.label}`,
    area: `k${index + 1}`,
    tone: "panel",
    label: group.label,
    summary: group.items.join(", "),
    images: [],
    title: group.label,
    detail: <ul className={styles.skills}>{group.items.map((item) => <li key={item}>{item}</li>)}</ul>,
  })),
  ...(education ? [{
    id: "education",
    area: "edu",
    tone: "paper",
    label: "Education",
    summary: `${education.specialty}, GPA ${education.gpa}`,
    images: [],
    title: `${education.major}, ${education.specialty}`,
    detail: <Meta items={[education.school, education.period, `GPA ${education.gpa}`]} />,
  } satisfies WallTile] : []),
  ...cvData.certifications.map((item, index): WallTile => ({
    id: item.url,
    area: `p${index + 1}`,
    tone: "paper",
    label: "Certificate",
    summary: item.name.split(" (")[0],
    images: [],
    title: item.name,
    detail: (
      <>
        <Meta items={[item.issuer, item.date]} />
        <p className={styles.text}>{item.description}</p>
        <Links links={[{ label: "See the certificate", href: item.url }, ...(item.demoUrl ? [{ label: "What I built with it", href: item.demoUrl }] : [])]} />
      </>
    ),
  })),
  ...contactData.map((item, index): WallTile => ({
    id: item.href,
    area: `c${index + 1}`,
    tone: "signal",
    label: item.label,
    // Lets a long address break after its @ or slash, not inside a word.
    summary: item.value.replace(/[@/]/g, "$&\u200B"),
    images: [],
    title: item.label,
    detail: <p className={styles.big}><SmartLink href={item.href}>{item.value}</SmartLink></p>,
  })),
  ...smallProjectData.map((project, index): WallTile => ({
    id: project.id,
    area: `x${index + 1}`,
    tone: "image",
    label: project.name,
    images: project.images,
    title: project.name,
    detail: projectDetail(project),
  })),
];
