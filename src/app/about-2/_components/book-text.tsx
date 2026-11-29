import type { CvModel } from "~/types";

import type { BookStat } from "./book/type";

type BookTextProps = { cv: CvModel; stats: BookStat[] };

const trimmed = (items: string[]) => items.map((item) => item.trim()).filter(Boolean);

/**
 * The book's words as plain HTML, for screen readers and search engines — the
 * canvas pages are pictures to them. Visually hidden, never removed.
 */
export const BookText = ({ cv, stats }: BookTextProps) => (
  <article className="sr-only">
    <h1>{cv.name}</h1>
    <p>{cv.title} · {cv.location}</p>
    <section>
      <h2>About</h2>
      {trimmed(cv.objective).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      <ul>{stats.map((stat) => <li key={stat.label}>{stat.label}: {stat.value}</li>)}</ul>
    </section>
    {cv.education.length > 0 && (
      <section>
        <h2>Education</h2>
        {cv.education.map((edu) => (
          <p key={edu.school}>{edu.school}, {edu.period}. {edu.major} — {edu.specialty}. GPA {edu.gpa}.</p>
        ))}
      </section>
    )}
    {cv.certifications.length > 0 && (
      <section>
        <h2>Certifications</h2>
        <ul>
          {cv.certifications.map((cert) => (
            <li key={cert.name}>
              {cert.url.trim() ? <a href={cert.url.trim()}>{cert.name}</a> : cert.name}
              {cert.issuer.trim() && ` — ${cert.issuer}`}
              {cert.demoUrl.trim() && <> (<a href={cert.demoUrl.trim()}>demo</a>)</>}
            </li>
          ))}
        </ul>
      </section>
    )}
    <section>
      <h2>Skills</h2>
      <dl>
        {cv.skills.map((group) => (
          <div key={group.label}><dt>{group.label}</dt><dd>{trimmed(group.items).join(", ")}</dd></div>
        ))}
      </dl>
    </section>
    <section>
      <h2>Experience</h2>
      {cv.experiences.map((exp) => (
        <div key={exp.company}>
          <h3>{exp.role}, {exp.company}</h3>
          <p>{exp.period}{exp.note.trim() && ` · ${exp.note}`}</p>
          <ul>{trimmed(exp.highlights).map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      ))}
    </section>
    <section>
      <h2>Projects</h2>
      {cv.projects.map((project) => (
        <div key={project.name}>
          <h3>{project.name}</h3>
          <p>{[project.kind, project.period, project.role].filter((part) => part.trim()).join(" · ")}</p>
          <p>Stack: {trimmed(project.stack).join(", ")}</p>
          <ul>{trimmed(project.highlights).map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      ))}
    </section>
    <section>
      <h2>Contact</h2>
      <ul>
        {cv.email.trim() && <li><a href={`mailto:${cv.email.trim()}`}>{cv.email}</a></li>}
        {cv.phone.trim() && <li><a href={`tel:${cv.phone.replace(/[^+\d]/g, "")}`}>{cv.phone}</a></li>}
        {cv.links.filter((link) => link.url.trim()).map((link) => <li key={link.url}><a href={link.url}>{link.label}</a></li>)}
        <li><a href="/cv">Printable CV</a></li>
      </ul>
    </section>
  </article>
);
