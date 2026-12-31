import { Archivo, Bodoni_Moda, JetBrains_Mono } from "next/font/google";

/** Every width from condensed to expanded, so one family covers all four pages. */
export const stageFont = Archivo({ subsets: ["latin", "vietnamese"], axes: ["wdth"], variable: "--font-stage" });
export const designFont = Bodoni_Moda({ subsets: ["latin"], style: "italic", variable: "--font-design", preload: false });
export const buildFont = JetBrains_Mono({ subsets: ["latin", "vietnamese"], variable: "--font-build", preload: false });
