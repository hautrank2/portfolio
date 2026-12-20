import type { Metadata } from "next";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Building2, Globe2, Layers3, Workflow } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardMotion } from "~/components/card-motion";
import { Github } from "~/components/icons/github";
import { HeroLiquid } from "~/components/panda-pointer/hero-liquid";
import { ImageGroup, PreviewImage } from "~/components/ui/image-preview";
import { cvData } from "~/data/cv";
import styles from "./project-detail.module.css";

const workIds: Record<string, string> = {
  "Video Management System (VMS)": "video-management-system",
  "Smart City": "smart-city",
  "ORION Factory Management": "orion-factory-management",
  "Data Lake": "data-lake",
  "MES POD Smart Factory": "mes-pod-smart-factory",
};

type WorkId = "video-management-system" | "smart-city" | "orion-factory-management" | "data-lake" | "mes-pod-smart-factory";
type DetailSection = { title: string; description?: string; items: string[]; kicker?: string };
type CaseStudyContent = {
  category: string;
  summary: string;
  context: string;
  image?: string;
  imageAlt?: string;
  imageCaption?: string;
  metrics?: { value: string; label: string }[];
  sections: DetailSection[];
  planned?: string[];
  source?: string;
  website?: string;
  gallery?: { src: string; alt: string; caption: string }[];
  architecture?: boolean;
};

const caseStudies: Record<WorkId, CaseStudyContent> = {
  "video-management-system": {
    category: "VIDEO MANAGEMENT · COMPANY PROJECT",
    summary: "A live video operations platform for monitoring cameras, event streams and AI detections across large industrial sites.",
    context: "Operators need a reliable picture of what is happening across hundreds of cameras. The platform brings live playback, event context and camera health into one workspace.",
    image: "/projects/vms-preview.webp",
    imageAlt: "Sanitized VMS live monitoring interface with camera feeds obscured",
    imageCaption: "VMS monitoring workspace · camera feeds and account details sanitized",
    metrics: [
      { value: "32", label: "live streams on one screen" },
      { value: "~2,000", label: "camera and event markers on map" },
      { value: "3", label: "playback paths with fallbacks" },
    ],
    sections: [
      { title: "Video that stays close to live", description: "I built a multi-protocol player and recovery behavior for unstable network and media conditions.", items: ["HLS playback with MSE-over-WebSocket and MP4 fallbacks.", "Playback speeds up or seeks to the live edge when latency drifts.", "Network and media errors recover with exponential-backoff retries."] },
      { title: "Backend and event visibility", description: "I worked across the frontend and FastAPI services that support the monitoring experience.", items: ["Built an API server for cameras, users, gateways and high-volume event ingestion.", "Refactored the backend into controller, service and repository layers, reducing redundant processing and algorithmic work.", "Added per-stream FPS, bitrate, latency, buffer and dropped-frame stats; aligned AI rule overlays to the actual video frame."] },
    ],
  },
  "smart-city": {
    category: "SMART CITY · COMPANY PROJECT",
    summary: "A multi-application operations platform that helps industrial park teams monitor energy, environment, water, security and land-use activity.",
    context: "Manual field data collection made it difficult to get a timely view across buildings, factories, warehouses and large industrial areas. The platform centralizes measurements and presents them through shared dashboards and maps.",
    image: "/projects/smart-city-1.png",
    imageAlt: "Smart City Overview dashboard showing Tan Phuoc Ward satellite map with security, environment, energy panels and event list",
    imageCaption: "Smart City Overview · security, environment, energy and live events",
    gallery: [
      { src: "/projects/smart-city-2.png", alt: "Smart City Resources & Environment dashboard with vector map, weather, hydro-meteorological stations, greenery and tree metrics", caption: "Resources & Environment dashboard" },
      { src: "/projects/smart-city-3.png", alt: "Smart City Energy & Lighting dashboard with satellite map, power consumption charts, lighting totals and electrical cabinet status", caption: "Energy & Lighting dashboard" },
    ],
    metrics: [
      { value: "10k+", label: "lines of one-off SCSS overrides replaced" },
      { value: "3", label: "industrial park areas described in the CV" },
      { value: "Multi-app", label: "environment, security and energy operations" },
    ],
    sections: [
      { title: "A shared operational picture", description: "I built frontend experiences for teams overseeing industrial sites and contributed to the product scope from an early stage.", items: ["Centralized manually collected data into cloud dashboards with real-time monitoring.", "Designed views for environment, security and energy operations across buildings, factories and warehouses.", "Worked with product owners, business analysts and AI, data and automation teams to shape needs into usable features."] },
      { title: "Backend services and IoT data ingestion", description: "I also built .NET backend services to manage devices and ingest telemetry from the IoT team.", items: ["Built CRUD APIs in .NET for device management.", "Consumed data from RabbitMQ sent by the IoT team and persisted it to the database.", "Exposed APIs for other backend services to call."] },
      { title: "A theme the team could extend", description: "I helped replace brittle visual overrides with a more maintainable UI foundation.", items: ["Designed the web theme and selected the UI libraries reused by later products.", "Replaced a 10,000+ line SCSS file of per-class Ant Design overrides with ConfigProvider theme tokens.", "Reorganized the codebase into clear pages, API and utility modules, with shared hooks."] },
    ],
  },
  "orion-factory-management": {
    category: "FACTORY OPERATIONS · COMPANY PROJECT",
    summary: "A factory management system for ORION, with real-time dashboards and a map of the site, designed in Figma and built in React.",
    context: "Factory teams needed one place to follow what was happening on site instead of piecing it together by hand. I took the product from Figma designs to a working React frontend.",
    image: "/img/orion_nnn.jpg",
    imageAlt: "Receiving a certificate of merit from the product manager for the ORION project",
    imageCaption: "Certificate of merit from the product manager · January 2025",
    sections: [
      { title: "From Figma to the screen", description: "I owned the experience end to end, from the first flows to the shipped frontend.", items: ["Designed the UI/UX in Figma, from user flows to high-fidelity screens.", "Built the React frontend from those designs.", "Worked with the product manager to turn operational requirements into screens."] },
      { title: "A live picture of the factory", description: "The frontend brings operational data and the site itself into one view.", items: ["Real-time dashboards for monitoring factory operations.", "An interactive map of the factory site through a map API.", "Recognized with a certificate of merit from the product manager."] },
    ],
  },
  "data-lake": {
    category: "DATA PLATFORM · COMPANY PROJECT",
    summary: "An Angular data management interface for exploring structured and unstructured data, inspecting schemas and tracking pipeline status.",
    context: "Data teams need to inspect large, varied datasets without losing their place between catalogs, schema details and pipeline activity. I focused on clear, consistent workflows for data-heavy screens.",
    sections: [
      { title: "Make dense data easier to work with", description: "I designed and implemented frontend workflows across catalog, schema and pipeline views.", items: ["Built form-heavy Angular screens with consistent validation and error handling.", "Created reusable Angular Material components styled with Tailwind CSS.", "Built a shared data table with sorting, filtering and pagination for reuse across the app."] },
    ],
  },
  "mes-pod-smart-factory": {
    category: "MANUFACTURING EXECUTION · COMPANY PROJECT · IN PROGRESS",
    summary: "A print-on-demand apparel factory system taking orders toward production planning, shop-floor execution, traceability, quality and handover.",
    context: "The MES is intended to sit between an external Order Platform and factory operations. It provides the production planning and tracking layer; a separate Unified Control System (UCS) is expected to coordinate physical equipment.",
    image: "/projects/mes-pod-smart-factory-preview.png",
    imageAlt: "MES factory operations dashboard showing a 3D factory layout and equipment operation timeline",
    imageCaption: "MES factory operations · 3D layout and machine status timeline",
    sections: [
      { title: "Implemented and contributed", kicker: "IMPLEMENTED · FRONTEND + BACKEND", description: "The repository has a substantial frontend application and backend foundation. Individual feature completeness varies by route.", items: ["Contributed to a modular Next.js 16, React 19 and TypeScript application, with shared layouts, UI, API modules, types, hooks, utilities and Vietnamese/English localization.", "Built a Three.js factory view with interactive navigation and live AMR positions from a separate simulator over server-sent events, proxied through a Next.js rewrite.", "Contributed to a layered ASP.NET Core 10 backend organized into API, Domain and Infrastructure projects.", "Configured Entity Framework Core with PostgreSQL/Npgsql, Redis connectivity and JWT validation. RabbitMQ and MinIO configuration exists; functioning integrations are not claimed here."] },
      { title: "Designed the manufacturing data model", kicker: "DESIGNED · DRAFT ERD", description: "I drafted the relational ERD from the product specification, feature list and end-to-end workflow analysis.", items: ["Modeled production requests and orders, order lines, production units, routing and BOM versions, work tasks, stations, equipment, print jobs, QC, materials, packaging, handover and audit/integration records.", "Documented factory-scoped business data, optimistic row versioning, append-only execution and audit records, and versioned approved configurations and artwork.", "Specified idempotency keys for future integrations and event ingestion. The ERD is a draft design artifact; it does not prove all represented tables exist in the current database."] },
    ],
    planned: [
      "Connect the external Order Platform to bring customer orders into MES and return production progress and results.",
      "Finalize the protocol and integration with UCS, the external factory hardware-control system.",
      "Verify business feature completeness and close the gap between the target architecture, draft ERD and current backend workflows.",
    ],
  },
};

const agentStudy: CaseStudyContent = {
  category: "RAG & AGENT STUDIO · PERSONAL PROJECT",
  summary: "A full-stack RAG studio: upload documents into knowledge bases, build agents on top of them and ask questions that stream back with cited sources.",
  context: "I built Agent Lab to learn agent engineering end to end instead of through a black box. Every step, from chunking and embedding to retrieval, prompting, tool calls and streaming, is visible and adjustable. It runs live as Panda Studio.",
  source: "https://github.com/hautrank2/agent-lab",
  website: "https://panda-studio.hautrank2.site/",
  image: "/projects/agent-lab/system-architecture.png",
  imageAlt: "Agent Lab system architecture: the browser client, the FastAPI server, the document ingestion pipeline and prompt orchestration",
  imageCaption: "System architecture · from document to answer",
  metrics: [
    { value: "5", label: "LLM providers behind one router" },
    { value: "768-d", label: "Gemini embedding per chunk" },
    { value: "≤ 6", label: "read-only tool calls per answer" },
  ],
  gallery: [
    { src: "/projects/agent-lab/system-architecture.png", alt: "Agent Lab system architecture", caption: "System architecture: ingestion pipeline and prompt orchestration" },
    { src: "/projects/agent-lab/qa-architecture.png", alt: "Question answering architecture of Agent Lab", caption: "Question answering: retriever, LLM router, tool executor and MongoDB stores" },
    { src: "/projects/agent-lab/document-processing.png", alt: "Document processing in five steps: upload, extract, chunk, embed, store", caption: "Document processing: one document, five transformations" },
  ],
  sections: [
    { title: "A visible document pipeline", kicker: "BUILT · INGESTION", description: "Uploading a file returns HTTP 202 straight away; a background worker turns it into a searchable knowledge index.", items: ["Extracts text into sections while keeping page and sheet references, then splits chunks with overlap (paragraph → sentence → word).", "Embeds each chunk with Gemini gemini-embedding-001 (768 dimensions, L2-normalised) and stores text, vector and metadata in MongoDB under a knowledge-base revision.", "Keeps the original file on local storage or Cloudflare R2, and offers a Lab page to try chunking and embedding settings before committing them."] },
    { title: "Answers that cite their sources", kicker: "BUILT · RAG + STREAMING", description: "An orchestrator builds the context, streams the answer and saves the whole turn.", items: ["Retrieves the top-k chunks above a minimum score by cosine similarity, or through MongoDB Atlas Vector Search.", "Streams answers over AG-UI 1.0 on server-sent events (ag-ui-protocol on the server, @ag-ui/client in the browser).", "Stores each conversation with its sources, prompt, tool calls and timing; a stream cut off mid-way is saved as stopped."] },
    { title: "Agents that use tools", kicker: "BUILT · TOOL USE", description: "An agent is configuration: model, prompt, knowledge and optional data sources.", items: ["An LLM router picks the provider and model: Groq, Gemini, OpenRouter, Claude or a local Ollama model.", "Read-only tools let an agent query SQL (SELECT only, checked with sqlglot), MongoDB, Hugging Face datasets and Google Drive or OneDrive files, for up to six tool turns.", "Next.js 16, React 19 and Tailwind CSS v4 on the client; FastAPI on Python 3.13 on the server; AG-UI integration tests run against mocks without a real LLM or database."] },
  ],
};

type PageProps = { params: Promise<{ id: string }> };

function getProjectId(name: string) {
  return workIds[name];
}

function getContent(id: string) {
  if (id === "agent-lab") return { title: "Agent Studio", period: "Dec 2026 – present", role: "Solo builder · frontend + backend", stack: ["Next.js 16", "React 19", "Tailwind CSS v4", "FastAPI", "Python 3.13", "MongoDB", "Gemini Embedding", "Groq", "AG-UI · SSE"], data: agentStudy };
  const project = cvData.projects.find((item) => getProjectId(item.name) === id);
  if (!project) return null;
  return { title: project.name, period: project.period, role: project.role, stack: project.stack, data: caseStudies[id as WorkId], project };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const content = getContent(id);
  return content ? { title: content.title, description: content.data.summary } : { title: "Project not found" };
}

function CaseVisual({ content, title }: { content: CaseStudyContent; title: string }) {
  if (content.image) {
    const stack = (content.gallery ?? []).filter((item) => item.src !== content.image);
    const total = stack.length + 1;

    return (
      <div className={styles.visualStack} data-stack={stack.length > 0 || undefined}>
        <figure className={styles.visual}>
          <PreviewImage src={content.image} alt={content.imageAlt ?? `${title} project screenshot`} className={styles.previewFill}>
            <Image src={content.image} alt={content.imageAlt ?? `${title} project screenshot`} fill priority sizes="(min-width: 1024px) 48vw, 100vw" className={styles.coverImage} />
            <span className={styles.imageShade} aria-hidden="true" />
          </PreviewImage>
          {(content.imageCaption || stack.length > 0) && (
            <figcaption>
              <span>{content.imageCaption}</span>
              {stack.length > 0 && <span className={styles.stackCount}>{total} photos</span>}
            </figcaption>
          )}
        </figure>
        {stack.map((item) => (
          <div key={item.src} className={styles.visualSheet}>
            <PreviewImage src={item.src} alt={item.alt} className={styles.previewFill}>
              <Image src={item.src} alt={item.alt} fill sizes="(min-width: 1024px) 48vw, 100vw" className={styles.coverImage} />
              <span className={styles.imageShade} aria-hidden="true" />
            </PreviewImage>
          </div>
        ))}
      </div>
    );
  }
  if (content.architecture) {
    return (
      <div className={`${styles.visual} ${styles.mesVisual}`}>
        <div className={styles.visualTag}><Workflow size={15} /> SYSTEM MAP</div>
        <div className={styles.pipeline} aria-label="MES system integration status">
          <span className={styles.plannedNode}>Order<br />Platform<small>PLANNED</small></span><i className={styles.plannedLine} />
          <span className={styles.mesNode}>MES<small>APP + API</small></span><i className={styles.plannedLine} />
          <span className={styles.plannedNode}>UCS<small>PLANNED</small></span><i className={styles.plannedLine} />
          <span className={styles.plannedNode}>Factory<br />equipment<small>EXTERNAL</small></span>
        </div>
        <div className={styles.livePath}><span /> AMR simulator <ArrowUpRight size={14} /> Next.js SSE proxy <ArrowUpRight size={14} /> Factory 3D</div>
        <p className={styles.visualCaption}>{content.imageCaption}</p>
      </div>
    );
  }
  return null;
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const { id } = await params;
  const content = getContent(id);
  if (!content) notFound();

  const project = "project" in content ? content.project : undefined;
  const metrics = content.data.metrics;

  const planned = content.data.planned;
  const gallery = content.data.gallery;
  const chapterNo = (index: number) => String(index + 1).padStart(2, "0");

  return (
    <main className={styles.page}>
      <div className={styles.ambient} aria-hidden="true"><span /><span /><span /><span /></div>
      <CardMotion selector="[data-tilt]" />
      <ImageGroup>
      <article className={styles.caseStudy}>
        <Link href="/#projects" className={styles.back}><ArrowLeft size={16} /> All projects</Link>

        <header className={`${styles.hero} ${!content.data.image && !content.data.architecture ? styles.heroSolo : ""}`} data-panda-hero>
          <HeroLiquid />
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><span />{content.data.category}</p>
            <h1>{content.title}</h1>
            <p className={styles.summary}>{content.data.summary}</p>
            <p className={styles.context}>{content.data.context}</p>
            <div className={styles.heroMeta}>
              <span><Building2 size={15} /> {content.role}</span>
              <span><Layers3 size={15} /> {content.period}</span>
            </div>
            {(content.data.website || content.data.source) && <div className={styles.heroLinks}>
              {content.data.website && <a className={styles.source} href={content.data.website} target="_blank" rel="noopener noreferrer">Open live app <Globe2 size={16} /><ArrowUpRight size={15} /></a>}
              {content.data.source && <a className={styles.source} href={content.data.source} target="_blank" rel="noopener noreferrer">View source on GitHub <Github size={16} /><ArrowUpRight size={15} /></a>}
            </div>}
          </div>
          <CaseVisual content={content.data} title={content.title} />
        </header>

        <div className={styles.facts}>
          {metrics && <dl className={styles.metrics} aria-label="Project scale">
            {metrics.map((item) => <div className={styles.metric} key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
          </dl>}
          <div className={styles.stack}>
            <span className={styles.stackLabel}>Built with</span>
            <ul>{content.stack.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        </div>

        <div className={styles.chapters}>
          {content.data.sections.map((section, index) => (
            <section className={styles.chapter} key={section.title}>
              <div className={styles.chapterHead}>
                <span className={styles.chapterNo}>{chapterNo(index)}</span>
                <p className={styles.kicker}>{section.kicker ?? (project ? "MY CONTRIBUTION" : "IN PROGRESS")}</p>
                <h2>{section.title}</h2>
                {section.description && <p className={styles.chapterLede}>{section.description}</p>}
              </div>
              <ul className={styles.points}>{section.items.map((item) => <li key={item}><span className={styles.bead} aria-hidden="true" />{item}</li>)}</ul>
            </section>
          ))}

          {planned && <section className={`${styles.chapter} ${styles.planned}`}>
            <div className={styles.chapterHead}>
              <span className={styles.chapterNo}>{chapterNo(content.data.sections.length)}</span>
              <p className={styles.kicker}>NEXT / PLANNED</p>
              <h2>What is still ahead</h2>
              <p className={styles.chapterLede}>These are target integrations and validation work, not completed production features.</p>
            </div>
            <ul className={styles.points}>{planned.map((item) => <li key={item}><span className={styles.bead} aria-hidden="true" />{item}</li>)}</ul>
          </section>}
        </div>

        {!content.data.image && gallery && <section className={styles.gallery} aria-label="Project images">
          <div className={styles.galleryHead}>
            <span className={styles.chapterNo}>{chapterNo(content.data.sections.length + (planned ? 1 : 0))}</span>
            <p className={styles.kicker}>GALLERY</p>
            <h2>Diagrams and screens</h2>
          </div>
          <div className={styles.galleryGrid}>
            {gallery.map((item, index) => (
              <figure key={item.src} className={styles.galleryItem} data-tilt>
                <PreviewImage src={item.src} alt={item.alt} className={styles.galleryButton}>
                  <Image src={item.src} alt={item.alt} fill sizes={index === 0 ? "(min-width: 1024px) 60vw, 100vw" : "(min-width: 1024px) 30vw, 100vw"} className={styles.galleryImage} />
                </PreviewImage>
                <figcaption><span>{String(index + 1).padStart(2, "0")} / {String(gallery.length).padStart(2, "0")}</span><em>{item.caption}</em></figcaption>
              </figure>
            ))}
          </div>
        </section>}

        {project?.name === "MES POD Smart Factory" && <p className={styles.statusNote}>
          <span className={styles.statusDot} /><span><strong>How to read this case study</strong> — The ERD and system flow describe the intended design. Order Platform and UCS are external dependencies; their end-to-end integrations are planned. The current AMR visualization consumes a separate simulator stream through a Next.js rewrite.</span>
        </p>}

        <footer className={styles.footerNav}>
          <Link href="/#projects"><ArrowLeft size={16} /> Back to selected projects</Link>
        </footer>
      </article>
      </ImageGroup>
    </main>
  );
}
