import type { Metadata } from "next";
import { Caveat, EB_Garamond } from "next/font/google";

import { cvData } from "~/data/cv";
import { cvStats } from "~/utils/cv";

import { AboutBook } from "./_components/book";
import { BookText } from "./_components/book-text";

// Only the book uses these faces; the canvas reads them through the variables.
const serif = EB_Garamond({ subsets: ["latin", "vietnamese"], style: ["normal", "italic"], variable: "--font-book-serif" });
const hand = Caveat({ subsets: ["latin", "latin-ext"], variable: "--font-book-hand" });

export const metadata: Metadata = {
  title: "about-2",
  description: `${cvData.name} — ${cvData.title}. The about page, bound as a 3D book you can leaf through.`,
  // An experiment that duplicates /about; kept out of search until it replaces it.
  robots: { index: false, follow: true },
};

export default function AboutBookPage() {
  const cv = cvData;
  const stats = cvStats(cv);
  return (
    <div className={`${serif.variable} ${hand.variable}`}>
      <AboutBook cv={cv} stats={stats} year={new Date().getFullYear()} />
      <BookText cv={cv} stats={stats} />
    </div>
  );
}
