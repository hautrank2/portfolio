---
name: cv-tailor
description: Use when the user sends a job description (JD) — pasted text, a link or a file — and wants a CV PDF tailored to it. Builds a tailored copy of src/data/cv.json under cv-tailored/, renders it with the site's own PDF template, and reports how well it matches. Never changes the published CV.
argument-hint: "<JD text, link or file path>"
---

# Tailor the CV to a JD

JD: $ARGUMENTS

If the JD is empty, ask the user to paste it (or a link) and stop. A link is
read with the `web-fetch` agent; a file path with Read. A JD that cannot be
read (login wall, image only) → ask for the text.

## The one rule: never invent

The tailored CV may only say what is already true. Facts come from these
sources, and nowhere else:

- `src/data/cv.json` — the published CV, the main source.
- `src/app/project/[id]/page.tsx` — longer case studies (metrics, details).
- `src/data/projects.ts`, `src/data/experiences.ts` — side projects, dates.
- What the user says in chat.

Allowed: choose, reorder, shorten, merge, drop, and reword in the JD's own
words **when the meaning stays the same**. Not allowed: a skill, tool, number,
role, team size, date or result that is not in the sources. A JD requirement
with no matching fact is a **gap** — list it in the report, never paper over
it. "Used X once in a side project" does not become "experienced in X".

## Steps

1. **Folder.** `cv-tailored/<yyyy-mm-dd>-<company>-<role>/` (kebab-case,
   ASCII). The folder is gitignored: it holds a third-party JD and is never
   committed. Save the JD there as `jd.md`.
2. **Read the JD.** Pull out: the job title, must-have skills,
   nice-to-have skills, the domain, the seniority, and the words the JD uses
   for things (e.g. "REST API" vs "web service", "LLM" vs "AI").
3. **Read the sources** above, in full.
4. **Write `cv.json`** in that folder — the same shape as `src/data/cv.json`
   (it is checked by `normalizeCv`, so every field must be there):
   - `title` — the JD's job title when it is true for the user, otherwise the
     closest true one (Full-stack Developer, Frontend Developer, UI/UX
     Designer, AI Builder…). Keep it short.
   - `objective` — 2–3 short paragraphs aimed at this role and company. Keep
     the real goals (AI agents in the short term, Product Owner later) only
     where they help this JD; do not claim a goal the user never stated.
   - `skills` — JD-relevant groups and items first; drop items that only add
     noise for this role. Never add one.
   - `experiences` — keep the job; reorder and reword highlights toward the JD.
   - `projects` — the 3–5 most relevant, most relevant first. Trim each to the
     2–4 highlights that matter for this JD. Keep `url` where there is one.
   - `certifications` — keep the relevant ones.
   - Keep `name`, contact fields, `links`, `education` and `avatar` as they are.
   - English at **B2 level**: short sentences, common words, one idea per
     sentence. Keep technology names and numbers exactly as in the sources.
   - Aim for **2 pages, 3 at most** (the full published CV is 4). Cut the
     weakest highlights and projects before shrinking anything.
5. **Render the PDF** with the site's template. The dev server must be running
   on `localhost:8080` (`pnpm dev`; start it with the preview tool if it is
   not). File name: `CV_TranTrungHau_<RoleInPascalCase>.pdf`, ASCII only,
   e.g. `CV_TranTrungHau_FrontendDeveloper.pdf`.

   ```bash
   node -e "const fs=require('fs');const d=process.argv[1];fs.writeFileSync(d+'/body.json',JSON.stringify({fileName:process.argv[2],cv:JSON.parse(fs.readFileSync(d+'/cv.json','utf8'))}))" "<folder>" "<FileName>.pdf"
   curl -sf -X POST -H "Content-Type: application/json" --data-binary @"<folder>/body.json" http://localhost:8080/api/cv/pdf -o "<folder>/<FileName>.pdf"
   ```

   `POST /api/cv/pdf` exists only in development and does not write any file
   in the repo. Delete `body.json` afterwards.
6. **Check the PDF**: it opens, and count its pages
   (`python -c "import re,sys;print(len(re.findall(rb'/Type\s*/Page[^s]',open(sys.argv[1],'rb').read())))" <pdf>`).
   More than 3 → cut and render again.
7. **Write `notes.md`** in the folder:
   - Match table: each must-have / nice-to-have → ✅ covered (where in the CV)
     / ⚠️ partly / ❌ gap.
   - What changed from the published CV (title, projects dropped or moved,
     skills hidden).
   - Gaps the user could honestly fill — a question, never a claim.
8. **Report in Vietnamese**: the PDF path (full path), the match summary, the
   main gaps, and any question for the user. Send the PDF with the file tool.

## Do not

- Edit `src/data/cv.json` or anything under `src/` for a single JD. If the user
  likes a new wording for every CV, offer to move it into `cv.json` — on
  their yes only.
- Commit anything from `cv-tailored/`.
- Stuff JD keywords into the CV where they are not true, or hide them in
  white text — both fail with a human reader.
