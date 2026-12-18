import { cvData } from "~/data/cv";
import { renderCvPdf } from "./_components/cv-pdf";

/**
 * Rendered once at build time: the CV only changes when `cv.json` is committed,
 * and every commit is a new build. In `pnpm dev` it re-renders per request, so
 * a Save in the editor shows up in the next download.
 */
export const dynamic = "force-static";

// Fixed rather than built from the title: the full title
// ("Full-stack Developer | UI/UX Designer | AI Builder") makes a long, unreadable
// name. ASCII-only, so every browser keeps it.
const fileName = "CV_TranTrungHau_FullstackDeveloper_UIUX_AIBuilder.pdf";

export async function GET() {
  const pdf = await renderCvPdf(cvData);

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      // Unlisted, like the `/cv` page: keep the file out of search results.
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
