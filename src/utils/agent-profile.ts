import { cvData } from "~/data/cv";
import { projectData } from "~/data/projects";
import { profileData } from "~/data/site";
import { getPosts, getTracks } from "~/utils/blog";

/**
 * The knowledge file the portfolio chatbot answers from, served at
 * `/ai/profile.md`. agent-lab fetches this URL into a knowledge base and
 * re-fetches it on Sync, so the CV, projects and blog stay the one source of
 * truth — nobody exports or uploads a copy by hand.
 *
 * Phone number and birthday are left out on purpose: whatever lands here can be
 * repeated verbatim to any visitor who asks the chatbot.
 */

// Blog links must be absolute: the chatbot answers on other pages and sites.
const SITE_URL = (
  cvData.links.find((link) => link.label.toLowerCase() === "portfolio")?.url ??
  "https://portfolio.hautrank2.site"
).replace(/\/$/, "");

const bullets = (items: string[]) => items.map((item) => `- ${item}`).join("\n");

/** `2025-02` → `Feb 2025`, so dates read the same as the CV's free text. */
const formatMonth = (value: string) => {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return value;
  return new Date(Date.UTC(year, month - 1)).toLocaleString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

/**
 * One `##` section per topic. A heading and the facts under it travel together
 * when agent-lab cuts the file into chunks, which keeps retrieval on target.
 */
export const buildAgentProfile = (): string => {
  const cv = cvData;

  const about = [
    `# ${cv.name} (${profileData.name}) — ${cv.title}`,
    `- Location: ${cv.location}`,
    `- Email: ${cv.email}`,
    ...cv.links.map((link) => `- ${link.label}: ${link.url}`),
    "",
    profileData.tagline,
    "",
    profileData.bio,
  ];

  const objective = ["## Career objective", ...cv.objective.flatMap((p) => [p, ""])];

  const skills = [
    "## Skills",
    ...cv.skills.map((group) => `- ${group.label}: ${group.items.join(", ")}`),
  ];

  const experiences = cv.experiences.flatMap((exp) => [
    `## Experience: ${exp.role} at ${exp.company} (${exp.period})`,
    ...(exp.note ? [exp.note] : []),
    bullets(exp.highlights),
    "",
  ]);

  const cvProjects = cv.projects.flatMap((project) => [
    `## Project: ${project.name} (${project.kind}, ${project.period})`,
    `- Role: ${project.role}`,
    `- Stack: ${project.stack.join(", ")}`,
    ...(project.url ? [`- Website: ${project.url}`] : []),
    bullets(project.highlights),
    "",
  ]);

  const showcase = [
    "## Showcase projects on the portfolio",
    ...projectData.map((project) => {
      const period = !project.end
        ? `since ${formatMonth(project.start)}`
        : project.end === project.start
          ? formatMonth(project.start)
          : `${formatMonth(project.start)} – ${formatMonth(project.end)}`;
      const stack = project.technologies.map((tech) => tech.title).join(", ");
      const links = project.links.map((link) => `${link.title}: ${link.url}`).join("; ");
      const learning = project.learning ? " Learning project." : "";
      return `- ${project.title} (${period}; ${stack}): ${project.desc}${learning}${links ? ` Links — ${links}` : ""}`;
    }),
  ];

  const education = [
    "## Education",
    ...cv.education.map(
      (edu) =>
        `- ${edu.school} (${edu.period}): ${edu.major}, ${edu.specialty}, GPA ${edu.gpa}`
    ),
  ];

  const certifications = [
    "## Certifications",
    ...cv.certifications.map((cert) => {
      const date = cert.date ? `, ${cert.date}` : "";
      return `- ${cert.name} (${cert.issuer}${date}): ${cert.description} ${cert.url}`;
    }),
  ];

  const learning = [
    "## What I write about on the blog",
    ...getTracks().map(
      (track) =>
        `- Roadmap "${track.title}"${track.description ? `: ${track.description}` : ""} — ${SITE_URL}${track.href}`
    ),
    ...getPosts().map((post) => `- Post "${post.title}" — ${SITE_URL}${post.href}`),
  ];

  return [
    ...about,
    "",
    ...objective,
    ...skills,
    "",
    ...experiences,
    ...cvProjects,
    ...showcase,
    "",
    ...education,
    "",
    ...certifications,
    "",
    ...learning,
    "",
  ].join("\n");
};
