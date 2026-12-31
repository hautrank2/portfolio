import type { Metadata } from "next";

import { cvData } from "~/data/cv";
import { yearsOfExperience } from "~/utils/cv";

import { contactData, recordProjectData, smallProjectData } from "../_components/record";
import { RootHeader } from "../_components/root-header";
import { SmartLink } from "../_components/smart-link";
import { CodeWall } from "./_components/code-wall";
import styles from "./lines.module.css";

export const metadata: Metadata = {
  title: "root-2 | lines",
  description: `${cvData.name}, ${cvData.title}. What is left once the mess is deleted.`,
  robots: { index: false, follow: false },
};

/** Every figure here is written somewhere on the CV. */
const figures = [
  { value: `${yearsOfExperience(cvData)}+`, note: "years building web products" },
  { value: "3", note: "products in my care at the same time" },
  { value: "32", note: "live camera streams on one screen" },
  { value: "2,000", note: "camera and event markers on one map" },
  { value: "10,000+", note: "lines of SCSS replaced with theme tokens" },
  { value: "300+", note: "historical figures in History Atlas" },
  { value: "100+", note: "tests behind HauBench" },
];

export default function LinesPage() {
  return (
    <div className={styles.page}>
      <div className={styles.header}><RootHeader /></div>

      <CodeWall>
        <h1 className={styles.name}>{cvData.name}</h1>
        <p className={styles.statement}>turns unclear requirements into a clear product.</p>
      </CodeWall>

      <section className={styles.section}>
        <p className={styles.story}>
          The wall you just deleted is a real job. On Smart City I replaced a 10,000+ line stylesheet with a set of theme tokens, then showed the team how to use them.
        </p>
        <dl className={styles.figures}>
          {figures.map((figure) => <div key={figure.note}><dd>{figure.value}</dd><dt>{figure.note}</dt></div>)}
        </dl>
      </section>

      <section className={styles.section}>
        <h2>About</h2>
        <div className={styles.columns}>{cvData.objective.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
      </section>

      {cvData.experiences.map((experience) => (
        <section key={experience.company} className={styles.section}>
          <h2>{experience.company.split(" - ")[0]}</h2>
          <p className={styles.meta}>
            <strong>{experience.role}</strong>
            <span>{experience.company}</span>
            <span>{experience.period}</span>
            {experience.note && <span>{experience.note}</span>}
          </p>
          <ul className={styles.columns}>{experience.highlights.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      ))}

      <div id="work">
        {[...recordProjectData, ...smallProjectData].map((project) => (
          <article key={project.id} className={styles.section}>
            <h2>{project.name.replace("Video Management System (VMS)", "Video Management")}</h2>
            <p className={styles.meta}>
              <strong>{project.kind}</strong>
              {project.period && <span>{project.period}</span>}
              {project.role && <span>{project.role}</span>}
              {project.links.map((item) => <SmartLink key={item.href} href={item.href}>{item.label}</SmartLink>)}
            </p>
            <ul className={styles.columns}>{project.highlights.map((item) => <li key={item}>{item}</li>)}</ul>
            {project.stack.length > 0 && <p className={styles.stack}>{project.stack.join(", ")}</p>}
          </article>
        ))}
      </div>

      <section className={styles.section}>
        <h2 className="sr-only">Skills</h2>
        <dl className={styles.skills}>
          {cvData.skills.map((group) => <div key={group.label}><dt>{group.label}</dt><dd>{group.items.join(", ")}</dd></div>)}
        </dl>
      </section>

      <section className={styles.section}>
        <h2>Education</h2>
        <div className={styles.papers}>
          {cvData.education.map((item) => (
            <article key={item.school}>
              <h3>{item.major}, {item.specialty}</h3>
              <p>{item.school}. {item.period}. GPA {item.gpa}.</p>
            </article>
          ))}
          {cvData.certifications.map((item) => (
            <article key={item.name}>
              <h3>{item.name}</h3>
              <p>{item.description}</p>
              <p className={styles.links}>
                <SmartLink href={item.url}>{[item.issuer, item.date].filter(Boolean).join(", ")}</SmartLink>
                {item.demoUrl && <SmartLink href={item.demoUrl}>What I built with it</SmartLink>}
              </p>
            </article>
          ))}
        </div>
      </section>

      <footer className={styles.contact}>
        <h2>Say hello</h2>
        <dl>
          {contactData.map((item) => (
            <div key={item.href}><dt>{item.label}</dt><dd><SmartLink href={item.href}>{item.value}</SmartLink></dd></div>
          ))}
        </dl>
        <p>{cvData.location}. Born {cvData.birthday}.</p>
      </footer>
    </div>
  );
}
