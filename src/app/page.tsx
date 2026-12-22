import type { Metadata } from "next";
import { ArrowUpRight, Bot, Building2, Code2, Globe2, Layers3 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Github } from "~/components/icons/github";
import { CardMotion } from "~/components/card-motion";
import { CvContactActions } from "~/components/cv/cv-contact-actions";
import { PandaPointer } from "~/components/panda-pointer";
import { HeroLiquid } from "~/components/panda-pointer/hero-liquid";
import { cvData } from "~/data/cv";
import { experienceData } from "~/data/experiences";
import { projectData } from "~/data/projects";
import { ExperienceShowcase } from "./_components/experience-showcase";
import { GlassBackdrop } from "./_components/glass-backdrop";
import { SkillGlobe } from "./_components/skill-globe";
import { ResumeSidebar } from "./about/_components/resume-sidebar";
import { TechIcon } from "./about/_components/tech-icon";
import {
  ResumeCertifications,
  ResumeContact,
  ResumeEducation,
  ResumeSection,
} from "./about/_components/resume-sections";
import styles from "./home-glass.module.css";

export const metadata: Metadata = {
  title: "Hau Tran · Full-stack Developer & AI Builder",
  description: `${cvData.name} — ${cvData.title}. CV, experience, skills and selected projects.`,
};

type AiProject = {
  id: string;
  title: string;
  eyebrow: string;
  description: string;
  website: string;
  github?: string;
  featured?: boolean;
};

const aiProjects: AiProject[] = [
  {
    id: "agent-lab",
    title: "Agent Studio",
    eyebrow: "RAG & agent studio · Live",
    description:
      "A full-stack RAG studio: knowledge bases, agents with read-only tools, and answers streamed over AG-UI with cited sources. Next.js + FastAPI + MongoDB.",
    website: "https://panda-studio.hautrank2.site/",
    github: "https://github.com/hautrank2/agent-lab",
    featured: true,
  },
  {
    id: "history-atlas",
    title: "History Atlas",
    eyebrow: "Vibe coding with Codex · Live",
    description:
      "A Vietnamese history site about Vietnam, England and China: periods, battles and 300+ historical figures. Built with Codex to test how well AI can make a UI with a clear style.",
    website: "https://studying-history.vercel.app/",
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
    <article data-card className={`${styles.projectCard} ${project.featured ? styles.featured : ""}`}>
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

export default function Home() {
  const cv = cvData;
  const contactActions = <CvContactActions name={cv.name} phone={cv.phone} email={cv.email} />;
  const legacyProjects = projectData.filter((project) => ["weather-forecast", "kevin-fans", "ops-desk-client"].includes(project.slug));
  // Personal projects in the CV have their own cards below; this list is the company work.
  const workProjects = cv.projects.filter((project) => project.kind !== "Personal project").map((project) => ({
    ...project,
    id: project.name === "Video Management System (VMS)" ? "video-management-system" : project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
  }));
  const skillGroups = cv.skills
    .map((group) => ({ label: group.label, items: group.items.map((item) => item.trim()).filter(Boolean) }))
    .filter((group) => group.items.length);
  // Team photos and the company site live in the older experience data, keyed by the short company name ("VNTT").
  const experiences = cv.experiences.map((experience) => {
    const extra = experienceData.find((item) => experience.company.startsWith(item.company));
    return { ...experience, href: extra?.href, photos: extra?.photos ?? [] };
  });
  const sections = [
    { id: "education", label: "Education", content: <ResumeEducation cv={cv} /> },
    ...(cv.certifications.length ? [{ id: "certifications", label: "Certificates", content: <ResumeCertifications cv={cv} /> }] : []),
    { id: "skills", label: "Skills", content: (
      <SkillGlobe
        label="Technology skills"
        groups={skillGroups.map((group) => group.label)}
        items={skillGroups.flatMap((group) => group.items.map((skill) => ({
          id: `${group.label}-${skill}`,
          group: group.label,
          node: (
            <span className={styles.skillChip} title={skill}>
              <TechIcon name={skill} size={17} />
              {skill}
            </span>
          ),
        })))}
      />
    ) },
    { id: "experience", label: "Experience", content: <ExperienceShowcase experiences={experiences} /> },
    { id: "projects", label: "Projects", content: (
      <div className={styles.projects}>
        <div className={styles.projectGroup}>
          <div className={styles.groupHeading}><Layers3 size={17} /><div><h3>Company projects</h3><p>Products and platforms I helped design and build at VNTT.</p></div></div>
          <div className={styles.projectGrid}>
            {workProjects.map((project) => <article data-card className={`${styles.projectCard} ${styles.workCard}`} key={project.id}>
              <div className={styles.projectIcon}><Layers3 size={19} /></div>
              <p className={styles.projectEyebrow}>{project.kind} · {project.period}</p><h3>{project.name}</h3>
              <p className={styles.projectRole}><Building2 size={14} aria-hidden /> {project.role}</p>
              <p className={styles.projectDescription}>{project.highlights[0]}</p>
              <ul className={styles.projectStack} aria-label="Technologies">
                {project.stack.map((tech) => <li key={tech}><TechIcon name={tech} size={14} />{tech}</li>)}
              </ul>
              <div className={styles.projectLinks}><Link href={`/project/${project.id}`}>View project <ArrowUpRight size={15} /></Link></div>
            </article>)}
          </div>
        </div>
        <div className={styles.projectGroup}>
          <div className={styles.groupHeading}><Bot size={17} /><div><h3>Personal projects</h3><p>Building with AI and learning to build agents.</p></div></div>
          <div className={styles.projectGrid}>{aiProjects.map((project) => <ProjectCard key={project.title} project={project} />)}</div>
        </div>
        <div className={styles.projectGroup}>
          <div className={styles.groupHeading}><Code2 size={17} /><div><h3>Built without AI</h3><p>Projects from my earlier hands-on coding journey.</p></div></div>
          <div className={styles.projectGrid}>
            {legacyProjects.map((project) => <article data-card className={styles.projectCard} key={project.slug}>
              <div className={styles.projectIcon}><Code2 size={19} /></div>
              <p className={styles.projectEyebrow}>Independent project</p><h3>{project.title}</h3><p className={styles.projectDescription}>{project.desc}</p>
              <div className={styles.projectLinks}>{project.links.filter((link) => link.kind !== "api").map((link) => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.kind === "github" ? (project.links.filter((item) => item.kind === "github").length > 1 ? link.title : "Source") : "Live"}{link.kind === "github" ? <Github size={15} /> : <Globe2 size={15} />}</a>)}</div>
            </article>)}
          </div>
        </div>
      </div>
    ) },
    { id: "contact", label: "Contact", content: <ResumeContact>{contactActions}</ResumeContact> },
  ];

  return (
    <div className={styles.page}>
      <GlassBackdrop />
      <div className="grid w-full grid-cols-[minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)]">
        <ResumeSidebar
          items={sections.map(({ id, label }) => ({ id, label }))}
          header={
            <div className={styles.profile}>
              <div className={styles.liquid}>
                <span className={styles.liquidDropA} aria-hidden="true" />
                <span className={styles.liquidDropB} aria-hidden="true" />
                <div className={styles.liquidShell}>
                  <div className={styles.avatar}>
                    {/* A half-body portrait: the CSS crops it to head and shoulders inside the liquid drop. */}
                    <Image src="/img/root-test/hau-hero-v2.png" alt={cv.name} width={1024} height={1536} sizes="260px" />
                  </div>
                  <span className={styles.liquidSheen} aria-hidden="true" />
                </div>
              </div>
              <div className={styles.profileText}>
                <p className={styles.profileName}>{cv.name}</p>
                <p className={styles.profileTitle}>{cv.title}</p>
              </div>
            </div>
          }
          footer={<a className={styles.download} href="/cv">View printable CV <ArrowUpRight size={15} /></a>}
        />
        <main className={styles.content} data-card-scope>
          <CardMotion selector="[data-card], [data-card-scope] .surface" />
          <div className={styles.intro} data-panda-hero>
            <HeroLiquid />
            <div className={styles.heroCopy}>
              <p className={styles.kicker}><span /> FULL-STACK DEVELOPER <i /> UI/UX DESIGNER <i /> AI BUILDER</p>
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
