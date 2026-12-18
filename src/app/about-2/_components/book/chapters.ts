import type { CvModel } from "~/types";

import type { BookChapterId, BookChapterSpec } from "./type";

const numerals = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

/**
 * The book's table of contents, in order. Pure data so the dock can render
 * before the pages are typeset; a section with nothing in it drops out.
 */
export const bookChapterSpecs = (cv: CvModel): BookChapterSpec[] => {
  const sections: [BookChapterId, string, boolean][] = [
    ["about", "About", cv.objective.some((line) => line.trim())],
    ["education", "Education", cv.education.length > 0],
    ["certifications", "Certifications", cv.certifications.length > 0],
    ["skills", "Skills", cv.skills.length > 0],
    ["experience", "Experience", cv.experiences.length > 0],
    ["projects", "Projects", cv.projects.length > 0],
    ["contact", "Contact", true],
  ];
  return [
    { id: "cover", label: "Cover", numeral: "" },
    { id: "contents", label: "Contents", numeral: "" },
    ...sections
      .filter(([, , present]) => present)
      .map(([id, label], index) => ({ id, label, numeral: numerals[index] ?? String(index + 1) })),
  ];
};

/** 2026 → "MMXXVI", for the cover and the imprint. */
export const toRoman = (value: number) => {
  const table: [number, string][] = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
    [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let rest = value;
  let out = "";
  for (const [amount, glyph] of table) {
    while (rest >= amount) { out += glyph; rest -= amount; }
  }
  return out;
};
