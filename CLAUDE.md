# Global Rules — Portfolio & Learning Blog

Personal portfolio for Hậu Trần. Five parts share one Next.js app:

- **Public site** — home, about, showcase, CV / resume.
- **Blog** — learning notes that grow into per-topic roadmaps. Kubernetes and
  Three.js are live.
- **Recipes** — a flat shelf of food and coffee notes.
- **Travel** — a photo gallery at `/travel`: home, destinations, one page per trip.
- **Admin** — a private, signed-in area (`/admin`) for the owner's work log.
  It is the only part backed by a database.

This file is always loaded. Two files it pulls in below are reusable across
projects — see `docs/rules/README.md` for how this whole set is organised
and how to carry it to a new repo.

@docs/rules/source-code-rule.md
@docs/rules/complex-component-rule.md

A third reusable rule — forms inside a dialog — is a **Skill**
(`.claude/skills/dialog-form/SKILL.md`) instead of an import here, because it
only applies to that one situation; see *Source Code Rules* below.

---

## Language & Communication

- Respond in **Vietnamese** by default unless the user writes in another language.
- Keep explanations concise. Prefer code over prose.
- Report what changed, what did not, and follow-ups. Say when something is
  unverified rather than implying it works.

---

## Tech Stack

| | |
| --- | --- |
| Framework | **Next.js 16** — App Router, RSC by default, Turbopack |
| Language | TypeScript 6, `strict: true` |
| UI | React 19 |
| Styling | **Tailwind CSS v4** — CSS-first config in `src/app/globals.css` |
| Components | **shadcn/ui** (`new-york`), Radix primitives, `lucide-react` icons |
| Theme | `next-themes` — class on `<html>`, dark by default, toggle in the header |
| Content | Markdown files in `content/` (blog, recipes, travel), no CMS |
| Markdown | `unified` — remark to rehype to **React elements** (`src/components/blog/markdown.tsx`) |
| Database | **MongoDB** via the official `mongodb` driver — admin area only |
| HTTP client | **axios** — browser calls via `~/lib/http-client`, server-to-external-API calls via `~/lib/http-server` |
| LLM | **`@anthropic-ai/sdk`** — Claude, server only, through `~/lib/anthropic` |
| Auth | `jose` (HS256 JWT in an httpOnly cookie) + `bcryptjs` |
| Forms & validation | `react-hook-form` + `zod` |
| Package manager | **pnpm** |
| Tests | none configured — do not invent a test command |

There is no Vite, no MUI, no Zustand, no ORM.

**TanStack is allowed on the client side only** (e.g. `@tanstack/react-query`,
`@tanstack/react-table`) — inside Client Components, i.e. the admin UI. Never
in a public page or a Server Component, and it does not replace the HTTP
clients below: a TanStack query still calls `~/lib/http-client`. It is not
installed yet; until admin data fetching moves to it, `useApiQuery` stays the
way admin pages read.

Two halves with different rules:

- **Public pages are static**, generated from files on disk. They never touch
  the database and never fetch on the client. Keep it that way — a blog page
  that needs MongoDB to render is a regression.
- **`/admin` and `/api` are dynamic.** Route handlers under `src/app/api/` read
  and write MongoDB; admin components call them through `~/lib/http-client`
  from their `hook.ts`. See *Admin, Auth & Database* below.
- The one deliberate exception is the chat with agent-lab's assistant, which
  calls agent-lab's public embed API from the visitor's browser. It appears
  twice: the floating widget in the root layout
  (`components/layouts/agent-widget.tsx`, agent-lab's own script) and the "Ask
  my agent" section on the home page (`app/_components/ask-agent`, our UI, through
  `~/lib/agent-chat`). Pages stay static, and the section requests nothing until
  the visitor asks. Both answer from `/ai/profile.md`, which agent-lab pulls
  after each deploy.

---

## Source Code Rules

Coding conventions live in their own files, imported at the top of this file.
Read them before writing code:

| File | Covers | Portability |
| --- | --- | --- |
| `docs/rules/source-code-rule.md` | TypeScript, code style, file naming, components, hooks, reuse, styling | Reusable — copy between projects |
| `docs/rules/complex-component-rule.md` | the `index.tsx` / `hook.ts` / `type.ts` component split | Reusable |
| `.claude/skills/dialog-form/SKILL.md` | forms inside a dialog | Reusable (assumes shadcn/ui) |

Those three are project-independent. **This file is the project-specific
half**: what the project is, its stack, content, admin, structure, this repo's
UI library and theme, legacy exceptions, and how to verify. For a new project,
copy the rules and the skill unchanged and rewrite this one, keeping its
outline.

---

## UI Library in This Repo

What is installed and where — the reuse rules themselves are in
`docs/rules/source-code-rule.md`:

| Folder | Contains |
| --- | --- |
| `src/components/ui/` | shadcn/ui primitives + components pulled from registries |
| `src/components/ai/` | chat/agent-oriented blocks (shadcn.io "AI" registry) |
| `src/components/kibo-ui/` | Kibo UI registry blocks — `code-block` only, not imported anywhere yet |
| `src/components/blog/` | the markdown pipeline only — shared by blog and recipes |
| `src/components/cv/` | CV pieces shared by `/cv` and `/about` |
| `src/components/sections/` | page sections used by more than one route |
| `src/components/layouts/` | header, footer, theme provider + toggle |
| `src/app/**/_components/` | views that belong to a single route — not general purpose |

Everything under `ui/` and `ai/` currently type-checks and lints clean — keep
it that way (`pnpm build` type-checks every file under `src/`).

One caveat to know before using a component: `ui/code-tabs`, `ui/code-editor`,
`ai/code-block` and `kibo-ui/code-block` highlight in the browser with `shiki`.
That is fine for a landing page, and wrong for the blog:

### Do not regress the blog pipeline

Markdown in `content/` is highlighted **at build time** (`rehype-pretty-code`
in `src/components/blog/markdown.tsx`), so the client downloads no highlighter.
Using a browser-`shiki` registry component in the blog would ship Shiki to
every reader and add a flash of unstyled code. `src/components/ui/code-block.tsx`
is what the pipeline maps `<pre>` to — keep it.

---

## Theme & Tailwind in This Repo

- Theme lives in `src/app/globals.css` under `@theme inline` and `:root` /
  `.dark`. Colours are `oklch` custom properties.
- The root layout wraps the app in `ThemeProvider`
  (`~/components/layouts/theme-provider`, `next-themes`): `attribute="class"`,
  `defaultTheme="dark"`, `enableSystem={false}`. `ThemeToggle` in the header
  switches it. The `dark:` variant is declared in `globals.css` as
  `@custom-variant dark (&:is(.dark *))`.
- `suppressHydrationWarning` on `<html>` is deliberate — `next-themes` writes
  the class before React hydrates. Do not remove it.
- Prose styling for rendered markdown is the `.prose-note` block in
  `globals.css`. It is hand-written — `@tailwindcss/typography` is not used.

---

## Legacy Exceptions

Code that predates a convention and is deliberately **not** being renamed:

- PascalCase component files under `app/_components/` and
  `app/showcase/_components/` — components are otherwise kebab-case.
- Components with a `PropsType` suffix (`RevealPropsType`,
  `PageHeaderPropsType`) — use `<ComponentName>Props` for anything new.
- `UseXxxProps = XxxProps & {}` empty extensions in existing `type.ts` files —
  harmless; new hooks derive their props per `complex-component-rule.md`.

---

## Content & the Blog

- Notes are `.md` files under `content/blog/<topic>/…`, nested to any depth.
- Ordering comes from the `order:` array in each folder's `index.md`, never from
  filenames or a numeric frontmatter field. Reordering means moving a line.
- An `order:` entry with no file behind it renders as a greyed **planned** node.
  That is the backlog, and it is intentional.
- File names are ASCII slugs; the Vietnamese title lives in frontmatter. The
  build runs on Linux and is case-sensitive — never rely on Windows casing.
- `draft: true` keeps a note out of the build entirely.
- Routing is one catch-all, `src/app/blog/[...slug]/page.tsx`. Adding a note
  never means adding a route file.
- Document titles are path-style with a fixed prefix: `htk2 | blog | k8s`. The
  prefix comes from `titlePrefixData` in `src/data/site.ts` via the root
  layout's `title.template` — pages only declare the part after it.
- A new top-level track is a new folder plus a line in `content/blog/index.md`.
  Its logo is optional and lives in `trackLogoData` (`src/data/blog.ts`).

### Writing notes

- Notes are written in Vietnamese, but **technical terms stay in English**:
  object, manifest, Pod, Deployment, Service, volume, mount target, rollout.
  Do not coin Vietnamese replacements ("bản khai" for a Kubernetes object) —
  the reader will meet the English word in `kubectl` output and in the docs.
  Full guide with examples: the `blog-writing` skill
  (`.claude/skills/blog-writing/SKILL.md`).
- Use one term for one thing across a track. In the k8s notes, *object* is a
  thing that exists in the cluster and *manifest* is the YAML file that
  declares it; do not swap them.
- Commands in a note must be ones that were actually run. When a step has a
  wait between two commands (a rollout, a deletion), say so or add the wait.

### Downloadable exercise code

- Source for a note's exercise is a **folder** under `public/code/<name>/`.
- `/code/<name>.zip` is built on demand by `src/app/code/[slug]/route.ts`.
  Never commit a `.zip` beside the folder — a stale one would be served first.

### Recipes

- Recipes are `.md` files in `content/recipes/`, loaded by `src/utils/recipes.ts`.
- They are a flat shelf, deliberately separate from the blog loader: no
  `order:`, no planned nodes, no nesting. Do not merge the two loaders.

### Travel photos

- A trip is a folder in `content/travel/<slug>/`: `index.md` (place, `coords`,
  cover, moments, captions, story) is written by hand, `photos.json` is generated.
- Camera originals go in `travel-originals/<slug>/`, which git ignores. Never put
  them in `public/`: they are large and carry exact locations.
- Add photos with `pnpm travel:import travel-originals/<slug>`. It reads iPhone
  HEIC as well as JPEG, writes web-sized WebP to `public/images/travel/<slug>/`
  with all metadata stripped, and keeps the capture data (GPS rounded to about
  1 km, or dropped with `--no-gps`) in the JSON. Photos already imported are
  skipped; `--force` redoes them.
- Each photo is of one thing: `me:` and `food:` in `index.md` list photo ids, and
  the rest are places. `moments:` maps the photo a stop starts at to its name;
  without it, pauses of 40 minutes split the day.
- **Photos are shown small, everywhere.** They are phone photos and do not hold up
  large: prints of about 100 to 230 px with a white edge and room around them, and
  about 290 px in the viewer. No full-bleed or full-screen photo; the place name is
  the only large thing on a page.
- `/travel` is every photo of the latest trip at once, tipped out around its name in
  no order: turned, overlapping, in mixed sizes. Pieces can be dragged, and a button
  shuffles them. A trip page has the same photos by time, and `/travel/destinations`
  lists every trip beside a map.
- `TravelHeader` is sticky on every travel page: back, the places, the theme. Its nav
  comes from `getTravelNav()`, so a new trip appears by itself. Back leaves `/travel`
  for the page the visitor came from, not for the last photo they opened.
- Cut-outs come from `cutouts:` in `index.md` (outlines in pixels of the published
  photo) through `pnpm travel:cut <slug>`, which needs the originals. `stand`, `sit`
  and `dot` dress the name, and any other name lies loose among the photos. All of
  them are optional.
- The mess is laid out by `utils/travel-scatter.ts` at build time, once each for a
  phone, a tablet and a desktop. It keeps photos of one moment apart and none of them
  buried. For another first layout, change the seed in `app/travel/page.tsx`.
- Trips run north to south.
- Pages are dotted paper in light and black album pages in dark, with one colour per
  trip (`ink:`) for the lettering, the line and the map. All of it is tokens in
  `app/travel/travel.css`; only the viewer takes the tone of its photo.
- The map is projected at build time from `world-atlas` and fits itself to the
  trips, so `country:` must match a Natural Earth name (`Vietnam`, `Japan`).

---

## Admin, Auth & Database

The admin area is small and private. Its rules exist to keep secrets and the
database out of everything else.

- **One way into MongoDB:** `getDb()` from `~/lib/db`. It caches the client on
  `globalThis`; never call `new MongoClient` anywhere else in `src/`.
- **Data access lives in `src/lib/<feature>.ts`** (`task.ts`, `logtime.ts`,
  `label.ts`), next to its `zod` schemas. Route handlers stay thin: check the
  session, validate, call the lib function, return JSON — using `requireAdmin`
  and `readBody` from `~/utils/api`.
- **Models live in `src/types/`** (`WorkProjectModel`, `TaskModel`,
  `LogtimeModel`, `LabelModel`)
  and are the one shape shared by the lib, the handlers and the admin UI. Each
  has an `…InputModel` for what a client may send.
- **Categories and tags are one thing twice.** They share `LabelModel`,
  `lib/label.ts` and the handlers in `utils/label-routes.ts`; a `LabelKindType`
  picks the collection. Do not fork them until their shapes really diverge.
- **Relations are stored as ids** and resolved in the lib. Deleting a category
  or tag also removes the references to it.
- **Tasks and projects are never deleted.** There is no `DELETE` endpoint and
  no delete button for them; they are closed by changing their status, so the
  logtimes pointing at them keep their history. Logtimes, categories and tags
  can still be deleted.
- **Every status has one colour**, in `taskStatusColorData` and
  `workProjectStatusColorData` (`~/data/admin`), shown through `StatusSelect` /
  `StatusDot`. Do not pick a colour for a status anywhere else.
- **`lib/` is only for code that talks to something outside the app:** MongoDB
  (`db`, `task`, `logtime`, `project`, `label`), HTTP (`http-client` for the
  browser, `http-server` for server-to-external-API calls), and one file per
  external service built on `http-server` (`github` — the GitHub admin page's
  PR/comment/line counts and commit diffs). `anthropic` is the one service
  that uses its vendor SDK instead of `http-server`; `code-review` joins the
  two for the GitHub page's on-demand review of a repo's latest commit.
  Everything else — content loaders, auth, schemas, date and paging helpers,
  route-handler helpers — lives in `utils/`. The one exception is
  `lib/utils.ts` (`cn`), which stays put because shadcn's CLI writes imports
  to `~/lib/utils`.
- **`localStorage` keys are declared in `localKeys`** (`~/utils/local`) and read
  and written through `readLocal` / `writeLocal`, never by a bare string.
- **Admin dates are pinned to one time zone** in `~/utils/admin-time` so the
  server and the browser agree on which day an entry belongs to.
- **Admin UI text is English.** Signed-in pages sit in `app/admin/(panel)/`,
  which provides the sidebar; its links come from `adminNavData`.
- **The whole admin UI is Client Components.** Every `page.tsx`, the
  `(panel)` layout and every `_components` file starts with `"use client"` and
  never imports a lib that touches MongoDB. The only server file under
  `app/admin/` is the root `layout.tsx`, which exports `metadata` (title and
  `noindex`) — a client file cannot. Do not add a layout just to set a title.
  The public site is the opposite — keep that RSC by default.
- **Content width is set once**, in `app/admin/(panel)/layout.tsx`. Pages and
  boards fill it; they do not set a `max-w-*` of their own.
- **`technologies` is a plain `string[]`** on tasks and logtimes. How a name
  looks (colour, logo) is client config in `src/data/technology-style.ts`; a
  name with no entry renders as plain text. Never store colour or logo in the
  database.
- **A logtime is a title, a day and a duration.** `durationMinutes` is stored
  in minutes; the form takes hours. There is no start / end time, and `note` is
  optional and usually empty.
- **Admin pages read through `useApiQuery`** (`~/hooks`) and write through
  `requestJson` (`~/lib/http-client`). After a write, `refreshApiQueries()`
  refetches what is on screen; lists with add / edit / delete get all of that
  from `useResourceDialog`.
- **Admin lists are tables paged by the API.** The page, page size and filters
  live in the URL (`?page=`, `?pageSize=`, `?status=`, `?project=`, `?month=`);
  the page reads them with `useSearchParams` + `parsePageQuery` (inside a
  `<Suspense>`), passes them on to the list endpoint and gets a `PageModel`
  back. Client code changes them through `useQueryParams`, never local state.
  A list endpoint answers with one page when `?page=` is present and with the
  whole list otherwise. The tasks page's Gantt view (the default; `?view=table` for the table) reads the
  whole list and applies the same filters on the client, since a timeline cannot
  be paged.
- **There is no middleware, and the UI is not the lock.** Every `/api` handler
  checks the session itself (`requireAdmin`) and returns `401`; a new handler
  without that check is public. The `(panel)` layout only hides the pages until
  `/api/auth/me` answers, and `useApiQuery` sends a `401` to the login page.
- **Validate every request body** with a `zod` schema via `safeParse`; read the
  body as `unknown`. Reject with `400`, never let a bad shape reach the driver.
- **Documents never leave the lib.** Map them to a `…Model` first: `_id`
  becomes a string `id`, `Date` becomes an ISO string.
- **Server only.** `~/lib/db`, `~/lib/http-server`, `~/utils/auth` and anything
  importing `mongodb` must not be imported from a Client Component.
- Admin routes are `noindex` through `src/app/admin/layout.tsx`.
- `PUT /api/cv` writes `src/data/cv.json` and answers `404` outside
  development on purpose — the CV is published through git, not at runtime.
- `POST /api/cv/pdf` renders any CV JSON with the `/cv/pdf` template and is
  also development-only. The `cv-tailor` skill uses it to make one PDF per job
  description into the gitignored `cv-tailored/` folder; it never writes
  `cv.json`.

### HTTP clients

- **Browser → same-origin `/api/*`:** `~/lib/http-client`. Export `httpClient`
  (a shared axios instance) plus `requestJson` (never throws — returns an
  `ApiResult<T>`, used by `useApiQuery` / `useResourceDialog`) and
  `getErrorMessage` (for forms that want axios's throw-on-failure behaviour and
  just need a message to show, e.g. the login form).
- **Server → external APIs** (GitHub, an LLM provider, …): `~/lib/http-server`.
  `createHttpServer({ baseURL, headers })` makes one instance per service —
  give each external integration its own file in `src/lib/<service>.ts`
  wrapping its own instance, rather than growing one shared client's config.
  Never import this from a Client Component; it is where secrets such as API
  keys get attached as headers.
- Do not add `fetch` calls anywhere in `src/` — go through one of the two
  clients above so timeouts, headers and error shape stay consistent. The
  exception is Claude: `~/lib/anthropic` uses `@anthropic-ai/sdk`, which owns
  its own retries, streaming and typed errors.
- `~/lib/agent-chat` is the one browser client for another origin: it streams
  answers from agent-lab with axios's `fetch` adapter. Load it with `import()`
  so public pages do not ship axios up front.

### Environment

| Variable | Used by | Notes |
| --- | --- | --- |
| `MONGODB_URI` | `lib/db.ts`, seed script | required for admin |
| `MONGODB_DB` | `lib/db.ts`, seed script | optional, defaults to `portfolio` |
| `AUTH_SECRET` | `utils/auth.ts` | at least 32 characters |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | `scripts/seed-admin.mjs` only | never read by the app |
| `GITHUB_TOKEN` | `lib/github.ts` | optional — raises the GitHub API rate limit; works unauthenticated without it |
| `NEXT_PUBLIC_LAB_URL` | `components/blog/lab-demo.tsx` | optional — origin of the deployed threejs-lab; without it `![…](lab:…)` demos render only in dev (pointing at `http://localhost:3005`) and are left out of the build |
| `HIDE_HOME_AVATAR` | `app/page.tsx` | optional — `TRUE` hides the avatar in the home page sidebar; read at build time, so a change needs a redeploy |
| `ANTHROPIC_API_KEY` | `lib/anthropic.ts` | optional — without it `POST /api/github/review` answers `503`; each review is a paid Claude call |
| `NEXT_PUBLIC_AGENT_WIDGET_URL`, `NEXT_PUBLIC_AGENT_WIDGET_KEY` | `components/layouts/agent-widget.tsx`, `data/agent.ts` | optional — the agent-lab chat widget (`https://<agent-lab-api>/api/public/widget.js`) and its public `pk_…` key; the widget and the home page's "Ask my agent" section render nothing unless both are set. The key is public by design — the agent-lab console limits it to this site's origin |

- `.github/workflows/agent-sync.yml` calls agent-lab's knowledge-base sync
  webhook after each successful Vercel production deploy, so the chat widget
  answers from the new `/ai/profile.md`. The webhook URL lives in the repo
  secret `AGENT_LAB_SYNC_HOOK`; without it the job skips.
- `.env*` is gitignored. Never commit a secret, print one, or paste one into a
  note. Only the bcrypt hash of the admin password is stored.
- `pnpm seed:admin` creates the admin user (or resets its password) and the
  indexes.
- `pnpm seed:k8s` rebuilds the Kubernetes course project, one task per section
  of `content/blog/k8s` and one logtime a day; `--dry` only prints the plan.
  It replaces only the documents it created itself (`seed: "k8s-course"`).
- An admin project is `WorkProjectModel` — `ProjectModel` is the public
  showcase entry and has nothing to do with the database.
- The public site must still build and run with none of these set.

---

## Folder Structure

```
content/
├── blog/              # markdown notes — the blog's source of truth
├── recipes/           # flat shelf of recipe notes
└── travel/<slug>/     # one trip: index.md by hand, photos.json from travel:import
travel-originals/      # camera originals, git-ignored; input of travel:import
public/                # static assets served as-is (never put drafts here)
└── code/<name>/       # exercise source, zipped on demand at /code/<name>.zip
scripts/               # Node scripts (seed-admin, seed-k8s-course, import-travel-photos, cut-travel-photos)
src/
├── app/               # App Router: routes, layouts, globals.css
│   ├── _components/   # sections used only by the home page
│   ├── <route>/_components/  # components used only by that route
│   ├── admin/         # login, plus the (panel) group: sidebar, logtime, tasks, projects, github
│   ├── api/           # route handlers: auth, projects, tasks, logtimes, categories, tags, cv, github (overview, review)
│   └── code/[slug]/   # builds the exercise zip
├── assets/fonts/
├── components/        # only what more than one route uses
│   ├── ui/            # shadcn primitives + registry components
│   ├── ai/            # AI-registry blocks
│   ├── kibo-ui/       # Kibo UI registry blocks
│   ├── blog/          # markdown pipeline
│   ├── cv/            # CV pieces shared by /cv and /about
│   ├── sections/      # sections shared by several pages
│   ├── layouts/       # header, footer, theme provider + toggle
│   └── icons/
├── data/              # static site content (profile, projects, cv.json)
├── hooks/             # shared hooks + barrel (useXxx.ts)
├── lib/               # talks to the outside: db, http-client, http-server, task, logtime, project, label, github, anthropic, code-review (+ cn)
├── styles/
├── types/             # shared types + barrel
└── utils/             # everything else: content loaders, auth, schema, admin-time, local, …
```

---

## Verification

Run these before claiming a task is done. All three must pass.

```bash
npx tsc --noEmit
pnpm lint
pnpm build
```

`pnpm build` type-checks every file under `src/`, so a broken component that
nothing imports still fails the build. Never report success without running it.

For anything visible in the browser, verify in the preview and say what you
observed — do not ask the user to check manually. Check light and dark.

The dev server runs on port **8080** (`pnpm dev`). Admin and `/api` changes
need a reachable MongoDB and the variables above; if they are not available,
say the change is unverified instead of guessing.

---

## What to Avoid

- Adding a route file per note — the catch-all already handles any depth.
- `dangerouslySetInnerHTML` for markdown — the pipeline returns React elements.
- Numeric prefixes or `order:` frontmatter fields for sequencing content.
- Client-side syntax highlighting anywhere in the blog.
- Putting drafts or notes in `public/` — everything there is publicly served.
- Making a public page depend on MongoDB or on a client-side fetch.
- An `/api` handler or admin page without a `getSession()` check.
- Opening a second MongoDB connection instead of using `getDb()`.
- Calling `fetch` directly instead of `~/lib/http-client` / `~/lib/http-server`.
- Committing `.env*`, or a `.zip` under `public/code/`.
- Translating established technical terms in notes into Vietnamese coinages.

---

## Agent Behaviour

- For work spanning more than one file, outline the plan before editing.
- Ask at most one clarifying question; infer the rest from the codebase.
- When fixing a bug, state the root cause in one sentence before the fix.
- Prefer the smallest change that solves the problem; do not refactor adjacent
  code unasked.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
