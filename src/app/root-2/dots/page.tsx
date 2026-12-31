import type { Metadata } from "next";

import { cvData } from "~/data/cv";
import { yearsOfExperience } from "~/utils/cv";

import { contactData, recordProjectData, type RootProjectModel, smallProjectData } from "../_components/record";
import { RootHeader } from "../_components/root-header";
import { SmartLink } from "../_components/smart-link";
import { DotField } from "./_components/dot-field";
import type { DotChapter, SceneId } from "./_components/dot-field/type";
import styles from "./dots.module.css";

export const metadata: Metadata = {
  title: "root-2 | dots",
  description: `${cvData.name}, ${cvData.title}, drawn in 2,000 dots.`,
  robots: { index: false, follow: false },
};

/** What the dots become for each project, by its id. */
const projectScenes: Record<string, { scene: SceneId; caption: string }> = {
  "video-management-system": { scene: "streams", caption: "32 live streams on one screen" },
  "mes-pod-smart-factory": { scene: "floor", caption: "Robots crossing the factory floor" },
  "smart-city": { scene: "city", caption: "A city that reports on itself" },
  "orion-factory-management": { scene: "meters", caption: "Electricity, water, gas and steam" },
  "data-lake": { scene: "lake", caption: "Loose data above, a catalog below" },
  "agent-lab": { scene: "agents", caption: "A question finding its three sources" },
  "hau-bench": { scene: "windows", caption: "Many repositories, one window" },
  "history-atlas": { scene: "spiral", caption: "Periods wound into one timeline" },
  "ops-desk-client": { scene: "tickets", caption: "The same tickets, on web and phone" },
};

const Links = ({ project }: { project: RootProjectModel }) =>
  project.links.length > 0 && (
    <p className={styles.links}>
      {project.links.map((item) => <SmartLink key={item.href} href={item.href}>{item.label}</SmartLink>)}
    </p>
  );

const chapters: DotChapter[] = [
  {
    id: "hello",
    scene: "portrait",
    caption: "Me, in 2,000 dots",
    content: (
      <>
        <h1 className={styles.name}>{cvData.name}</h1>
        <p className={styles.lead}>Full-stack developer, UI/UX designer and AI builder, {yearsOfExperience(cvData)}+ years in.</p>
        <p className={styles.text}>
          The video platform I work on puts about 2,000 markers on one map. This page uses the same number of dots to draw everything else.
        </p>
        <p className={styles.text}>{cvData.location}. Born {cvData.birthday}.</p>
      </>
    ),
  },
  {
    id: "about",
    scene: "plan",
    caption: "Unclear requirements, then a plan",
    content: (
      <>
        <h2>From unclear to planned</h2>
        {cvData.objective.map((paragraph) => <p key={paragraph} className={styles.text}>{paragraph}</p>)}
      </>
    ),
  },
  ...cvData.experiences.map((experience): DotChapter => ({
    id: "experience",
    scene: "days",
    caption: "One dot a day since March 2023. The red ones are my internship.",
    content: (
      <>
        <h2>{experience.role}</h2>
        <p className={styles.meta}>{experience.company}<br />{experience.period}{experience.note && `. ${experience.note}`}</p>
        <ul className={styles.list}>{experience.highlights.map((item) => <li key={item}>{item}</li>)}</ul>
      </>
    ),
  })),
  ...recordProjectData.map((project): DotChapter => ({
    id: project.id,
    ...(projectScenes[project.id] ?? { scene: "plan", caption: project.name }),
    content: (
      <>
        <h2>{project.name}</h2>
        <p className={styles.meta}>{project.kind}, {project.period}<br />{project.role}</p>
        <ul className={styles.list}>{project.highlights.map((item) => <li key={item}>{item}</li>)}</ul>
        <p className={styles.stack}>{project.stack.join(", ")}</p>
        <Links project={project} />
      </>
    ),
  })),
  {
    id: "smaller",
    scene: "ball",
    caption: "Two of these three are about football",
    content: (
      <>
        <h2>Smaller things</h2>
        {smallProjectData.map((project) => (
          <article key={project.id} className={styles.small}>
            <h3>{project.name}</h3>
            <p className={styles.text}>{project.highlights[0]}</p>
            <Links project={project} />
          </article>
        ))}
      </>
    ),
  },
  {
    id: "skills",
    scene: "skills",
    caption: "One block for each skill, one column for each group",
    content: (
      <>
        <h2>Skills</h2>
        <dl className={styles.skills}>
          {cvData.skills.map((group) => <div key={group.label}><dt>{group.label}</dt><dd>{group.items.join(", ")}</dd></div>)}
        </dl>
      </>
    ),
  },
  {
    id: "education",
    scene: "papers",
    caption: "One degree, four certificates",
    content: (
      <>
        <h2>Education</h2>
        {cvData.education.map((item) => (
          <article key={item.school} className={styles.small}>
            <h3>{item.major}, {item.specialty}</h3>
            <p className={styles.text}>{item.school}. {item.period}. GPA {item.gpa}.</p>
          </article>
        ))}
        {cvData.certifications.map((item) => (
          <article key={item.name} className={styles.small}>
            <h3>{item.name}</h3>
            <p className={styles.text}>{item.description}</p>
            <p className={styles.links}>
              <SmartLink href={item.url}>{[item.issuer, item.date].filter(Boolean).join(", ")}</SmartLink>
              {item.demoUrl && <SmartLink href={item.demoUrl}>What I built with it</SmartLink>}
            </p>
          </article>
        ))}
      </>
    ),
  },
  {
    id: "contact",
    scene: "name",
    caption: "The red dot is part of my name",
    content: (
      <>
        <h2>Say hello</h2>
        <dl className={styles.contacts}>
          {contactData.map((item) => (
            <div key={item.href}><dt>{item.label}</dt><dd><SmartLink href={item.href}>{item.value}</SmartLink></dd></div>
          ))}
        </dl>
        <p className={styles.links}><SmartLink href="/cv">Printable CV</SmartLink><SmartLink href="/about">About me</SmartLink></p>
      </>
    ),
  },
];

const skillCounts = cvData.skills.map((group) => group.items.length);

export default function DotsPage() {
  return (
    <div className={styles.page}>
      <div className={styles.header}><RootHeader /></div>
      <DotField chapters={chapters} skillCounts={skillCounts} />
    </div>
  );
}
