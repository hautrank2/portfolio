import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { ArrowUpRight, Bot, Code2, Globe2, Layers3 } from "lucide-react";
import Link from "next/link";
import { Github } from "~/components/icons/github";
import { CvContactActions } from "~/components/cv/cv-contact-actions";
import { PandaPointer } from "~/components/panda-pointer";
import { HeroLiquid } from "~/components/panda-pointer/hero-liquid";
import { cvData } from "~/data/cv";
import { projectData } from "~/data/projects";
import { ResumeSidebar } from "./about/_components/resume-sidebar";
import {
  ResumeCertifications,
  ResumeContact,
  ResumeEducation,
  ResumeExperience,
  ResumeSection,
} from "./about/_components/resume-sections";
import styles from "./home-glass.module.css";

export const metadata: Metadata = {
  title: "Hau Tran · Web Developer",
  description: `${cvData.name} — ${cvData.title}. CV, experience, skills and selected projects.`,
};

type AiProject = {
  id: string;
  title: string;
  eyebrow: string;
  description: string;
  website: string;
  github: string;
  featured?: boolean;
};

const aiProjects: AiProject[] = [
  {
    id: "agent-lab",
    title: "Agent Studio",
    eyebrow: "Agent builder · Active research",
    description:
      "My main learning project: a space to experiment with agent workflows, tools and the foundations of building useful AI agents.",
    website: "",
    github: "https://github.com/hautrank2/agent-lab",
    featured: true,
  },
  {
    id: "football-team",
    title: "Football Team",
    eyebrow: "AI-assisted project",
    description:
      "A football team project exploring how AI can support the product building process.",
    website: "https://football-team-gules.vercel.app/",
    github: "https://github.com/hautrank2/football-team",
  },
];

function ProjectCard({ project }: { project: AiProject }) {
  return (
    <article className={`${styles.projectCard} ${project.featured ? styles.featured : ""}`}>
      <div className={styles.projectIcon}><Bot size={19} /></div>
      <p className={styles.projectEyebrow}>{project.eyebrow}</p>
      <h3>{project.title}</h3>
      <p className={styles.projectDescription}>{project.description}</p>
      <div className={styles.projectLinks}>
        {project.id === "agent-lab" && <Link href={`/project/${project.id}`}>View project <ArrowUpRight size={15} /></Link>}
        {project.website && <a href={project.website} target="_blank" rel="noopener noreferrer">Live <Globe2 size={15} /></a>}
        {project.github && <a href={project.github} target="_blank" rel="noopener noreferrer">Source <Github size={15} /></a>}
      </div>
    </article>
  );
}

function SkillGlobe({ skills }: { skills: string[] }) {
  const midpoint = Math.ceil(skills.length / 2);
  const rings = [skills.slice(0, midpoint), skills.slice(midpoint)];
  return (
    <div className={styles.skillWorld} aria-label="Technology skills">
      <div className={`${styles.skillOrbit} ${styles.skillOrbitNear}`}>
        {rings[0].map((skill, index) => (
          <span key={skill} style={{ "--angle": `${(360 / rings[0].length) * index}deg` } as CSSProperties}><i>{skill}</i></span>
        ))}
      </div>
      <div className={`${styles.skillOrbit} ${styles.skillOrbitFar}`}>
        {rings[1].map((skill, index) => (
          <span key={skill} style={{ "--angle": `${(360 / rings[1].length) * index}deg` } as CSSProperties}><i>{skill}</i></span>
        ))}
      </div>
      <div className={styles.skillCore} aria-hidden="true"><Code2 size={28} /><span>MY TOOLKIT</span></div>
    </div>
  );
}

export default function Home() {
  const cv = cvData;
  const contactActions = <CvContactActions name={cv.name} phone={cv.phone} email={cv.email} />;
  const legacyProjects = projectData.filter((project) => ["weather-forecast", "kevin-fans", "ops-desk-client"].includes(project.slug));
  const workProjects = cv.projects.map((project) => ({
    ...project,
    id: project.name === "Video Management System (VMS)" ? "video-management-system" : project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
  }));
  const sections = [
    { id: "education", label: "Education", content: <ResumeEducation cv={cv} /> },
    ...(cv.certifications.length ? [{ id: "certifications", label: "Certificates", content: <ResumeCertifications cv={cv} /> }] : []),
    { id: "skills", label: "Skills", content: <SkillGlobe skills={cv.skills.flatMap((group) => group.items.map((item) => item.trim()).filter(Boolean))} /> },
    { id: "experience", label: "Experience", content: <ResumeExperience cv={cv} /> },
    { id: "projects", label: "Projects", content: (
      <div className={styles.projects}>
        <div className={styles.projectGroup}>
          <div className={styles.groupHeading}><Layers3 size={17} /><div><h3>Company projects</h3><p>Products and platforms I helped design and build at VNTT.</p></div></div>
          <div className={styles.projectGrid}>
            {workProjects.map((project) => <article className={`${styles.projectCard} ${styles.workCard}`} key={project.id}>
              <div className={styles.projectIcon}><Layers3 size={19} /></div>
              <p className={styles.projectEyebrow}>{project.kind} · {project.period}</p><h3>{project.name}</h3><p className={styles.projectDescription}>{project.highlights[0]}</p>
              <div className={styles.projectLinks}><Link href={`/project/${project.id}`}>View project <ArrowUpRight size={15} /></Link></div>
            </article>)}
          </div>
        </div>
        <div className={styles.projectGroup}>
          <div className={styles.groupHeading}><Code2 size={17} /><div><h3>Built without AI</h3><p>Projects from my earlier hands-on coding journey.</p></div></div>
          <div className={styles.projectGrid}>
            {legacyProjects.map((project) => <article className={styles.projectCard} key={project.slug}>
              <div className={styles.projectIcon}><Code2 size={19} /></div>
              <p className={styles.projectEyebrow}>Independent project</p><h3>{project.title}</h3><p className={styles.projectDescription}>{project.desc}</p>
              <div className={styles.projectLinks}>{project.links.filter((link) => link.kind !== "api").map((link) => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.kind === "github" ? "Source" : "Live"}{link.kind === "github" ? <Github size={15} /> : <Globe2 size={15} />}</a>)}</div>
            </article>)}
          </div>
        </div>
        <div className={styles.projectGroup}>
          <div className={styles.groupHeading}><Layers3 size={17} /><div><h3>AI projects</h3><p>Building with AI and learning to build agents.</p></div></div>
          <div className={styles.projectGrid}>{aiProjects.map((project) => <ProjectCard key={project.title} project={project} />)}</div>
        </div>
      </div>
    ) },
    { id: "contact", label: "Contact", content: <ResumeContact>{contactActions}</ResumeContact> },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.ambient} aria-hidden="true" />
      <div className="grid w-full grid-cols-[minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)]">
        <ResumeSidebar
          items={sections.map(({ id, label }) => ({ id, label }))}
          header={null}
          footer={<a className={styles.download} href="/cv">View printable CV <ArrowUpRight size={15} /></a>}
        />
        <main className={styles.content}>
          <div className={styles.intro} data-panda-hero>
            <HeroLiquid />
            <div className={styles.heroCopy}>
              <p className={styles.kicker}><span /> WEB DEVELOPER <i /> HO CHI MINH CITY</p>
              <h1>I build useful products <em>from idea to interface.</em></h1>
              <p className={styles.heroLede}>{cv.objective[0]}</p>
              <div className={styles.introLinks}><Link href="#projects">Explore projects <ArrowUpRight size={16} /></Link><a href="/cv">Printable CV <ArrowUpRight size={16} /></a></div>
            </div>
            <div className={styles.pandaVisual} data-panda-visual>
              <div className={styles.pandaStage} data-panda-stage>
                <span className={styles.pandaAura} aria-hidden="true" />
                <PandaPointer
                  src="/showcase/liquid-panda-coding-v2.webp"
                  alt="A liquid glass panda coding on its laptop"
                />
                <span className={styles.pandaLens} aria-hidden="true"><i /><i /></span>
              </div>
              <div className={styles.pandaCaption}><span className={styles.codeIcon} aria-hidden="true">&lt;/&gt;</span><span>panda.tsx <i /> coding something good</span></div>
              <p className={styles.pandaNote}>A softer touch. Thoughtful engineering.</p>
            </div>
          </div>
          {sections.map((section, index) => <ResumeSection key={section.id} id={section.id} index={index + 1} title={section.label}>{section.content}</ResumeSection>)}
        </main>
      </div>
    </div>
  );
}
