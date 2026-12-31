import { cvData } from "~/data/cv";

import styles from "./full-record.module.css";
import { recordProjectData, smallProjectData } from "./record";
import { SmartLink } from "./smart-link";

/** The whole CV, set like the credits at the end of a show. */
export const FullRecord = () => (
  <section className={styles.record} aria-labelledby="record-title">
    <h2 id="record-title" className={styles.title}>Full credits</h2>

    <div className={styles.group}>
      <h3>About</h3>
      <div className={styles.about}>
        {cvData.objective.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
    </div>

    <div className={styles.group}>
      <h3>Experience</h3>
      <div>
        {cvData.experiences.map((experience) => (
          <article key={experience.company} className={styles.entry}>
            <div className={styles.side}>
              <h4>{experience.role}</h4>
              <p>{experience.company}</p>
              <p>{experience.period}</p>
              {experience.note && <p>{experience.note}</p>}
            </div>
            <ul>{experience.highlights.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
        ))}
      </div>
    </div>

    <div className={styles.group}>
      <h3>Projects</h3>
      <div>
        {[...recordProjectData, ...smallProjectData].map((project) => (
          <article key={project.id} className={styles.entry}>
            <div className={styles.side}>
              <h4>{project.name}</h4>
              <p>{[project.kind, project.period].filter(Boolean).join(", ")}</p>
              {project.role && <p>{project.role}</p>}
              <p className={styles.links}>
                {project.links.map((item) => <SmartLink key={item.href} href={item.href}>{item.label}</SmartLink>)}
              </p>
            </div>
            <div>
              <ul>{project.highlights.map((item) => <li key={item}>{item}</li>)}</ul>
              {project.stack.length > 0 && <p className={styles.stack}>{project.stack.join(", ")}</p>}
            </div>
          </article>
        ))}
      </div>
    </div>

    <div className={styles.group}>
      <h3>Skills</h3>
      <dl className={styles.skills}>
        {cvData.skills.map((group) => (
          <div key={group.label}><dt>{group.label}</dt><dd>{group.items.join(", ")}</dd></div>
        ))}
      </dl>
    </div>

    <div className={styles.group}>
      <h3>Education</h3>
      <div>
        {cvData.education.map((item) => (
          <article key={item.school} className={styles.entry}>
            <div className={styles.side}><h4>{item.major}</h4><p>{item.period}</p></div>
            <p>{item.school}. {item.specialty}, GPA {item.gpa}.</p>
          </article>
        ))}
        {cvData.certifications.map((item) => (
          <article key={item.name} className={styles.entry}>
            <div className={styles.side}>
              <h4>{item.name}</h4>
              <p>{[item.issuer, item.date].filter(Boolean).join(", ")}</p>
              <p className={styles.links}>
                <SmartLink href={item.url}>Certificate</SmartLink>
                {item.demoUrl && <SmartLink href={item.demoUrl}>What I built with it</SmartLink>}
              </p>
            </div>
            <p>{item.description}</p>
          </article>
        ))}
      </div>
    </div>
  </section>
);
