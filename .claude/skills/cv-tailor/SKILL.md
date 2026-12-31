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
- `src/data/demos.ts` — hands-on demos, e.g. the AWS EKS deployment.
- The user's own repos: the ones linked in `projects.ts`, or a path the user
  gives. Read only. Check that the user wrote the part you cite
  (`git shortlog`, `git blame`), and do not count framework boilerplate — the
  sample tests NestJS generates are not "wrote unit tests".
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
   - `title` — **copied from the published CV**, also for a frontend-only or
     backend-only JD: the user presents as full-stack. The objective says
     "Full-stack Developer" too; show the JD's focus in what follows.
   - `objective` — 3 short paragraphs:
     1. Who the user is, in the JD's stack.
     2. What sets them apart: joined products at the very start, before there
        was a BA, so they can do BA work and work well with the PO. Add the
        side projects that match the JD.
     3. The short-term and long-term goals, **copied from the published CV**.
        The user wants these kept. Do not write "I want to join <company>…".
        If a goal pulls away from the JD, say so in the report and suggest a
        wording; change it only on their yes.
   - `skills` — JD-relevant groups and items first; drop items that only add
     noise for this role. Never add one.
   - `experiences` — keep the job; reorder and reword highlights toward the JD.
   - `projects` — **keep every project** of the published CV. Company projects
     come first and personal projects always last; inside each half, the most
     relevant first. `kind` is only ever `Company project` or
     `Personal project`. To save room, trim highlights (2–4 each), never drop a
     project. Keep `url` where there is one.
   - `certifications` — keep the relevant ones.
   - Keep `name`, contact fields, `links`, `education` and `avatar` as they are.
   - English at **B2 level**: short sentences, common words, one idea per
     sentence. Keep technology names and numbers exactly as in the sources.
   - **3 pages at most** (the full published CV is 3). Cut the weakest
     highlights before shrinking anything.
5. **Render the PDF** with the site's template. The dev server must be running
   on `localhost:8080` (`pnpm dev`; start it with the preview tool if it is
   not). File name: `CV_TranTrungHau_<RoleInPascalCase>.pdf`, ASCII only,
   e.g. `CV_TranTrungHau_FrontendDeveloper.pdf`.

   ```bash
   node -e "const fs=require('fs');const d=process.argv[1];fs.writeFileSync(d+'/body.json',JSON.stringify({fileName:process.argv[2],cv:JSON.parse(fs.readFileSync(d+'/cv.json','utf8'))}))" "<folder>" "<FileName>.pdf"
   curl -sf -X POST -H "Content-Type: application/json" --data-binary @"<folder>/body.json" http://localhost:8080/api/cv/pdf -o "<folder>/<FileName>.pdf"
   ```

   `POST /api/cv/pdf` exists only in development and does not write any file
   in the repo. It scales the photo down, so the file is about 100 KB; job
   sites often refuse more than 2 MB. Delete `body.json` afterwards.
6. **Check the PDF**: it opens, and count its pages
   (`python -c "import re,sys;print(len(re.findall(rb'/Type\s*/Page[^s]',open(sys.argv[1],'rb').read())))" <pdf>`).
   More than 3 → cut and render again. Over 2 MB → the photo was not scaled;
   if the code is right, the dev server is holding an old module: save
   `cv-pdf.tsx` again and re-render. Then Read the PDF and look at every page.
7. **Write `notes.md`** in the folder:
   - Match table: each must-have / nice-to-have → ✅ covered (where in the CV)
     / ⚠️ partly / ❌ gap.
   - What changed from the published CV (title, highlights cut, projects moved,
     skills hidden).
   - Gaps the user could honestly fill — a question, never a claim.
8. **Report in Vietnamese**: the PDF path (full path), the match summary, the
   main gaps, and any question for the user. Send the PDF with the file tool.

## Do not

- Edit `src/data/cv.json` or anything under `src/` for a single JD. If the user
  likes a new wording for every CV, offer to move it into `cv.json` — on
  their yes only. When the user asks for a new fact in the main CV too, edit
  `cv.json`, then check that `/cv/pdf` is still 3 pages.
- Commit anything from `cv-tailored/`.
- Stuff JD keywords into the CV where they are not true, or hide them in
  white text — both fail with a human reader.
