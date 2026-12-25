import { cvData } from "~/data/cv";
import { renderCvPdf } from "../_components/cv-pdf";

/**
 * The same CV as `/cv/pdf` with the photo scaled down, for application forms
 * that refuse files over 2 MB. Static for the same reason.
 */
export const dynamic = "force-static";

// Not the name of the full file, so the two are easy to tell apart on disk.
const fileName = "CV_TranTrungHau.pdf";

export async function GET() {
  const pdf = await renderCvPdf(cvData, { compact: true });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
