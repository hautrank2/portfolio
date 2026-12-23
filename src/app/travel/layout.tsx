import { Archivo, Phudu } from "next/font/google";
import "./travel.css";

const travelFont = Archivo({
  variable: "--font-travel",
  subsets: ["latin", "vietnamese"],
  axes: ["wdth"],
});

/** Drawn after hand-painted Vietnamese shop signs, so the marks (ạ, ộ, ẩ) are part of the letters. */
const letteringFont = Phudu({
  variable: "--font-lettering",
  subsets: ["latin", "vietnamese"],
});

const TravelLayout = ({ children }: LayoutProps<"/travel">) => (
  <div className={`${travelFont.variable} ${letteringFont.variable}`}>{children}</div>
);

export default TravelLayout;
