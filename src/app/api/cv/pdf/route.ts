import { renderCvPdf } from "~/app/cv/pdf/_components/cv-pdf";
import { normalizeCv } from "~/utils/cv";

/** Keeps a caller-chosen name safe for a header and every file system. */
const safeFileName = (value: unknown) => {
  const name = typeof value === "string" ? value.replace(/[^A-Za-z0-9_.-]+/g, "") : "";
  return name.endsWith(".pdf") && name.length > 4 ? name : "CV.pdf";
};

/**
 * Renders any CV JSON with the same template as `/cv/pdf`, without touching
 * `cv.json`. The `cv-tailor` skill uses it to make one PDF per job description.
 * Development only, like `PUT /api/cv`: on a deployed site it does not exist.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return new Response(null, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body is not JSON." }, { status: 400 });
  }

  const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  // Accept `{ cv, fileName }` or a bare CV.
  const cv = normalizeCv("cv" in record ? record.cv : body);
  if (!cv) {
    return Response.json({ error: "Body is not a CV." }, { status: 400 });
  }

  // These files are uploaded to job sites, which often cap them at 2 MB.
  const pdf = await renderCvPdf(cv, { compact: true });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeFileName(record.fileName)}"`,
    },
  });
}
