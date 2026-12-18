import type {
  CvCertificationModel,
  CvEducationModel,
  CvExperienceModel,
  CvLinkModel,
  CvModel,
  CvProjectModel,
  CvSkillGroupModel,
} from "~/types";

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const str = (value: unknown) => (typeof value === "string" ? value : "");

const strList = (value: unknown) =>
  Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];

const recordList = <T>(value: unknown, map: (item: UnknownRecord) => T) =>
  Array.isArray(value) ? value.filter(isRecord).map(map) : [];

/**
 * Coerces anything JSON-shaped into a complete `CvModel`, or `null` when it is
 * not a CV at all. Missing fields become empty rather than failing the whole
 * import, so a file from an older shape still opens.
 */
export const normalizeCv = (value: unknown): CvModel | null => {
  if (!isRecord(value) || typeof value.name !== "string") return null;

  return {
    name: value.name,
    title: str(value.title),
    avatar: str(value.avatar),
    phone: str(value.phone),
    birthday: str(value.birthday),
    email: str(value.email),
    location: str(value.location),
    links: recordList<CvLinkModel>(value.links, (item) => ({
      label: str(item.label),
      url: str(item.url),
    })),
    objective: strList(value.objective),
    education: recordList<CvEducationModel>(value.education, (item) => ({
      school: str(item.school),
      period: str(item.period),
      major: str(item.major),
      specialty: str(item.specialty),
      gpa: str(item.gpa),
    })),
    certifications: recordList<CvCertificationModel>(
      value.certifications,
      (item) => ({
        name: str(item.name),
        issuer: str(item.issuer),
        description: str(item.description),
        date: str(item.date),
        url: str(item.url),
        demoUrl: str(item.demoUrl),
      })
    ),
    skills: recordList<CvSkillGroupModel>(value.skills, (item) => ({
      label: str(item.label),
      items: strList(item.items),
    })),
    experiences: recordList<CvExperienceModel>(value.experiences, (item) => ({
      company: str(item.company),
      role: str(item.role),
      period: str(item.period),
      note: str(item.note),
      highlights: strList(item.highlights),
    })),
    projects: recordList<CvProjectModel>(value.projects, (item) => ({
      name: str(item.name),
      kind: str(item.kind),
      period: str(item.period),
      role: str(item.role),
      stack: strList(item.stack),
      highlights: strList(item.highlights),
      url: str(item.url),
    })),
  };
};

/** A link typed in the editor that points at this site rather than off it. */
export const isInternalUrl = (url: string) => url.trim().startsWith("/");

/**
 * The editor keeps list fields exactly as typed — a trailing comma or space is
 * mid-keystroke, not garbage — so tidy them only on the way out.
 */
export const tidyCv = (cv: CvModel): CvModel => {
  const clean = (items: string[]) =>
    items.map((item) => item.trim()).filter(Boolean);

  return {
    ...cv,
    objective: clean(cv.objective),
    skills: cv.skills.map((group) => ({ ...group, items: clean(group.items) })),
    experiences: cv.experiences.map((exp) => ({
      ...exp,
      highlights: clean(exp.highlights),
    })),
    projects: cv.projects.map((project) => ({
      ...project,
      stack: clean(project.stack),
      highlights: clean(project.highlights),
    })),
  };
};

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/**
 * Years since the earliest "Mon YYYY" in the experience entries (the internship
 * note counts), rounded down to the half year: 3.5 → "3.5+". Computed at build
 * time, so it ticks over on the next deploy rather than on its own.
 */
export const yearsOfExperience = (cv: CvModel) => {
  const dates = cv.experiences
    .flatMap(
      (exp) => `${exp.period} ${exp.note}`.match(/[A-Z][a-z]{2} \d{4}/g) ?? []
    )
    .map((text) => {
      const [month, year] = text.split(" ");
      return new Date(Number(year), MONTHS.indexOf(month ?? ""), 1);
    })
    .filter((date) => !Number.isNaN(date.getTime()));
  if (dates.length === 0) return null;

  const start = Math.min(...dates.map((date) => date.getTime()));
  const years = (Date.now() - start) / (365.25 * 24 * 60 * 60 * 1000);
  return Math.floor(years * 2) / 2;
};

/** The three headline figures shown on `/about` and in the book on `/about-2`. */
export const cvStats = (cv: CvModel) => {
  const years = yearsOfExperience(cv);
  const technologies = new Set(
    cv.skills.flatMap((group) => group.items.map((item) => item.trim()))
  );
  return [
    ...(years ? [{ label: "Years building", value: `${years}+` }] : []),
    { label: "Projects", value: String(cv.projects.length) },
    { label: "Technologies", value: String(technologies.size) },
  ];
};
