/** A labelled link on the CV header — LinkedIn, GitHub, the portfolio itself. */
export type CvLinkModel = {
  label: string;
  url: string;
};

export type CvEducationModel = {
  school: string;
  period: string;
  major: string;
  specialty: string;
  /** Free text, so the scale travels with it: `3.2/4`. */
  gpa: string;
};

export type CvCertificationModel = {
  name: string;
  issuer: string;
  /** Short, outcome-focused summary of the skills covered by the credential. */
  description: string;
  /** When it was issued, as free text: `Aug 2026`. */
  date: string;
  /** The issuer's credential page, for anyone who wants to verify it. */
  url: string;
  /**
   * Something built with what the certificate taught — a path on this site
   * (`/demo/k8s-aws`) or a full URL. Empty hides the demo button.
   */
  demoUrl: string;
};

/** One row of the skills table: `Frontend` → `React, Angular, Next.js`. */
export type CvSkillGroupModel = {
  label: string;
  items: string[];
};

export type CvExperienceModel = {
  company: string;
  role: string;
  period: string;
  /** Free-text line under the role, e.g. an internship before the full-time role. */
  note: string;
  highlights: string[];
};

export type CvProjectModel = {
  name: string;
  /** `Company project` / `Personal project` — shown next to the period. */
  kind: string;
  period: string;
  role: string;
  stack: string[];
  highlights: string[];
  /** The live site, for anyone who wants to try it. Empty hides the link. */
  url: string;
};

export type CvModel = {
  name: string;
  title: string;
  /** Photo in the top-left corner — a path under `public/` or a full URL. */
  avatar: string;
  phone: string;
  birthday: string;
  email: string;
  location: string;
  links: CvLinkModel[];
  /** One entry per paragraph. */
  objective: string[];
  education: CvEducationModel[];
  certifications: CvCertificationModel[];
  skills: CvSkillGroupModel[];
  experiences: CvExperienceModel[];
  projects: CvProjectModel[];
};

/** One PDF version in the download menu on `/cv`. */
export type CvDownloadModel = {
  label: string;
  description: string;
  href: string;
};
