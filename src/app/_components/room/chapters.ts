import type { RoomChapter, RoomSection, RoomSpot } from "./type";

export const chapters: RoomChapter[] = [
  { id: "overview", label: "The room", subtitle: "HAU TRAN / WEB DEVELOPER", title: "Welcome to my room.", camera: [11.8, 9.4, 13.6], target: [0, 1.15, 0] },
  { id: "experience", label: "Experience", subtitle: "01 / EXPERIENCE", title: "Experience", camera: [7.6, 5.7, 6.7], target: [1.8, 1.15, -1] },
  { id: "projects", label: "Projects", subtitle: "02 / PROJECTS", title: "Projects", camera: [2.8, 3.2, 3.6], target: [-.25, 1.65, -2.4] },
  { id: "education", label: "Education", subtitle: "03 / EDUCATION", title: "Education", camera: [-.5, 3.5, -1.1], target: [2.2, 1.25, 1.1] },
  { id: "contact", label: "Contact", subtitle: "04 / CONTACT", title: "Contact", camera: [7.2, 5.7, 8.9], target: [.6, .9, .6] },
];

export const spotSections: Record<RoomSpot, RoomSection> = {
  about: "experience",
  collection: "projects",
  tech: "projects",
  life: "education",
  dog: "contact",
  contact: "contact",
};

export const detailTitles: Record<RoomSection, string> = {
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  contact: "Contact",
};

export const detailDescriptions: Record<RoomSection, string> = {
  experience: "Roles, teams, and the work behind the code.",
  projects: "Professional work and side projects.",
  education: "Education and certifications.",
  contact: "Email, social profiles, and location.",
};
