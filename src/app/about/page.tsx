import type { Metadata } from "next";
import { Globe } from "lucide-react";
import type { IconType } from "react-icons";
import { FaGithub, FaLinkedinIn } from "react-icons/fa6";
import { CvContactActions } from "~/components/cv/cv-contact-actions";
import { cvData } from "~/data/cv";
import { cvStats } from "~/utils/cv";
import { ResumeSidebar } from "./_components/resume-sidebar";
import {
  ResumeAbout,
  ResumeCertifications,
  ResumeContact,
  ResumeEducation,
  ResumeExperience,
  ResumeProfile,
  ResumeProjects,
  ResumeSection,
  ResumeSkills,
  type ResumeStats,
} from "./_components/resume-sections";

export const metadata: Metadata = {
  title: "about",
  description: `${cvData.name} — ${cvData.title}. An interactive resume: experience, projects and the stack behind them.`,
};

/** Icon for a CV link by its label; anything else gets a globe. */
const linkIcons: Record<string, IconType> = {
  github: FaGithub,
  linkedin: FaLinkedinIn,
};

export default function AboutPage() {
  const cv = cvData;
  const stats: ResumeStats = cvStats(cv);

  const contactActions = (
    <CvContactActions
      name={cv.name}
      phone={cv.phone}
      email={cv.email}
    />
  );

  // One list drives both the sidebar and the page, so a section with nothing
  // in it (no certificates yet) drops out of both and the numbering closes up.
  const sections = [
    {
      id: "about",
      label: "About",
      content: <ResumeAbout cv={cv} stats={stats} />,
    },
    {
      id: "education",
      label: "Education",
      content: <ResumeEducation cv={cv} />,
    },
    ...(cv.certifications.length > 0
      ? [
          {
            id: "certifications",
            label: "Certifications",
            content: <ResumeCertifications cv={cv} />,
          },
        ]
      : []),
    { id: "skills", label: "Skills", content: <ResumeSkills cv={cv} /> },
    {
      id: "experience",
      label: "Experience",
      content: <ResumeExperience cv={cv} />,
    },
    { id: "projects", label: "Projects", content: <ResumeProjects cv={cv} /> },
    {
      id: "contact",
      label: "Contact",
      content: <ResumeContact>{contactActions}</ResumeContact>,
    },
  ];

  return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)]">
      <ResumeSidebar
        items={sections.map(({ id, label }) => ({ id, label }))}
        header={
          <ResumeProfile
            cv={cv}
            actions={
              <CvContactActions
                name={cv.name}
                phone={cv.phone}
                email={cv.email}
                showCopy={false}
                size="sm"
              />
            }
          />
        }
        footer={
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {cv.links
                .filter((link) => link.url.trim())
                .map((link) => {
                  const Icon = linkIcons[link.label.toLowerCase()] ?? Globe;
                  return (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={link.label}
                      title={link.label}
                      className="grid size-9 place-items-center rounded-full border border-border/60 text-foreground/70 transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:text-primary"
                    >
                      <Icon className="size-4" />
                    </a>
                  );
                })}
            </div>
          </div>
        }
      />

      <div className="mx-auto w-full max-w-4xl min-w-0 space-y-28 px-4 pt-16 pb-24 sm:space-y-36 sm:px-8 lg:px-12 lg:py-12">
        {sections.map((section, index) => (
          <ResumeSection
            key={section.id}
            id={section.id}
            index={index + 1}
            title={section.label}
          >
            {section.content}
          </ResumeSection>
        ))}
      </div>
    </div>
  );
}
