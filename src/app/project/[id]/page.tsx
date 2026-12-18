import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Bot, Building2, Code2, Layers3, Workflow } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Github } from "~/components/icons/github";
import { cvData } from "~/data/cv";
import styles from "./project-detail.module.css";

const workIds: Record<string, string> = {
  "Video Management System (VMS)": "video-management-system",
  "Smart Industrial Park": "smart-industrial-park",
  "Data Lake": "data-lake",
  "MES POD Smart Factory": "mes-pod-smart-factory",
};

type WorkId = "video-management-system" | "smart-industrial-park" | "data-lake" | "mes-pod-smart-factory";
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
  "smart-industrial-park": {
    category: "INDUSTRIAL OPERATIONS · COMPANY PROJECT",
    summary: "A multi-application operations platform that helps industrial park teams monitor energy, environment, water, security and land-use activity.",
    context: "Manual field data collection made it difficult to get a timely view across buildings, factories, warehouses and large industrial areas. The platform centralizes measurements and presents them through shared dashboards and maps.",
    image: "/projects/smart-industrial-park-preview.webp",
    imageAlt: "Sanitized Smart Industrial Park map interface with parcel details and metrics obscured",
    imageCaption: "Smart Industrial Park map · parcel details and operational figures sanitized",
    metrics: [
      { value: "10k+", label: "lines of one-off SCSS overrides replaced" },
      { value: "3", label: "industrial park areas described in the CV" },
      { value: "Multi-app", label: "environment, security and energy operations" },
    ],
    sections: [
      { title: "A shared operational picture", description: "I built frontend experiences for teams overseeing industrial sites and contributed to the product scope from an early stage.", items: ["Centralized manually collected data into cloud dashboards with real-time monitoring.", "Designed views for environment, security and energy operations across buildings, factories and warehouses.", "Worked with product owners, business analysts and AI, data and automation teams to shape needs into usable features."] },
      { title: "A theme the team could extend", description: "I helped replace brittle visual overrides with a more maintainable UI foundation.", items: ["Designed the web theme and selected the UI libraries reused by later products.", "Replaced a 10,000+ line SCSS file of per-class Ant Design overrides with ConfigProvider theme tokens.", "Reorganized the codebase into clear pages, API and utility modules, with shared hooks."] },
    ],
  },
  "data-lake": {
    category: "DATA PLATFORM · COMPANY PROJECT",
    summary: "An Angular data management interface for exploring structured and unstructured data, inspecting schemas and tracking pipeline status.",
    context: "Data teams need to inspect large, varied datasets without losing their place between catalogs, schema details and pipeline activity. I focused on clear, consistent workflows for data-heavy screens.",
    image: "/projects/data-lake-preview.webp",
      imageAlt: "Sanitized Data Lake administration table with sample group labels and private update details removed",
      imageCaption: "Data Lake administration screen · real row values replaced with sample labels",
    sections: [
      { title: "Make dense data easier to work with", description: "I designed and implemented frontend workflows across catalog, schema and pipeline views.", items: ["Built form-heavy Angular screens with consistent validation and error handling.", "Created reusable Angular Material components styled with Tailwind CSS.", "Built a shared data table with sorting, filtering and pagination for reuse across the app."] },
    ],
  },
  "mes-pod-smart-factory": {
    category: "MANUFACTURING EXECUTION · COMPANY PROJECT · IN PROGRESS",
    summary: "A print-on-demand apparel factory system taking orders toward production planning, shop-floor execution, traceability, quality and handover.",
    context: "The MES is intended to sit between an external Order Platform and factory operations. It provides the production planning and tracking layer; a separate Unified Control System (UCS) is expected to coordinate physical equipment.",
    imageCaption: "Architecture view · proposed external integrations are marked as planned",
    architecture: true,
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
  category: "AGENT BUILDER · PERSONAL RESEARCH",
  summary: "My main learning project: a lab for studying agent builders and experimenting with how useful agents are put together.",
  context: "I am using Agent Lab to understand the design choices behind agents: how they reason through a task, use tools and move through a workflow. It is the project I am investing most of my learning time in right now.",
  source: "https://github.com/hautrank2/agent-lab",
  sections: [
    { title: "What I am exploring", description: "The project is an ongoing research and learning space rather than a finished product claim.", items: ["Agent builder concepts and the parts that make up an agent workflow.", "Tool use and orchestration: how an agent connects decisions to useful actions.", "Ways to make agent behavior understandable, bounded and dependable."] },
    { title: "Why this matters to me", description: "Agent Studio is where I am building practical understanding of a field I want to work in deeply.", items: ["Test ideas in a real codebase while learning agent engineering.", "Turn what I learn into reusable patterns for future AI-assisted products."] },
  ],
};

type PageProps = { params: Promise<{ id: string }> };

function getProjectId(name: string) {
  return workIds[name];
}

function getContent(id: string) {
  if (id === "agent-lab") return { title: "Agent Studio", period: "Ongoing research", role: "Agent builder · learning project", stack: ["Agent workflows", "Tool use", "AI-assisted development"], data: agentStudy };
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
    return (
      <figure className={styles.visual}>
        <Image src={content.image} alt={content.imageAlt ?? `${title} project screenshot`} fill priority sizes="(min-width: 1024px) 48vw, 100vw" className={styles.coverImage} />
        <span className={styles.imageShade} aria-hidden="true" />
        {content.imageCaption && <figcaption>{content.imageCaption}</figcaption>}
      </figure>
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
  return (
    <div className={`${styles.visual} ${styles.agentVisual}`}>
      <div className={styles.agentOrb}><Bot size={50} strokeWidth={1.2} /></div>
      <span className={styles.agentNode}>GOAL</span><span className={styles.agentNode}>TOOLS</span><span className={styles.agentNode}>ACTIONS</span>
      <div className={styles.agentCaption}><Code2 size={14} /> agent-lab <span>·</span> exploring</div>
    </div>
  );
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const { id } = await params;
  const content = getContent(id);
  if (!content) notFound();

  const project = "project" in content ? content.project : undefined;
  const metrics = content.data.metrics;

  return (
    <main className={styles.page}>
      <div className={styles.ambient} aria-hidden="true" />
      <article className={styles.caseStudy}>
        <Link href="/#projects" className={styles.back}><ArrowLeft size={16} /> All projects</Link>

        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><span />{content.data.category}</p>
            <h1>{content.title}</h1>
            <p className={styles.summary}>{content.data.summary}</p>
            <div className={styles.heroMeta}>
              <span><Building2 size={15} /> {content.role}</span>
              <span><Layers3 size={15} /> {content.period}</span>
            </div>
            {content.data.source && <a className={styles.source} href={content.data.source} target="_blank" rel="noopener noreferrer">View source on GitHub <Github size={16} /><ArrowUpRight size={15} /></a>}
          </div>
          <CaseVisual content={content.data} title={content.title} />
        </header>

        <div className={styles.stackBar}>
          <span className={styles.stackLabel}>TOOLS & TECHNOLOGY</span>
          <ul>{content.stack.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>

        {metrics && <section className={styles.metrics} aria-label="Project scale">
          {metrics.map((item) => <div className={styles.metric} key={item.label}><strong>{item.value}</strong><span>{item.label}</span></div>)}
        </section>}

        {project && <section className={styles.contextCard}>
          <div className={styles.sectionKicker}><span>01</span> THE CONTEXT</div>
          <div><h2>The problem space</h2><p>{content.data.context}</p></div>
        </section>}

        <div className={styles.sectionGrid}>
          {content.data.sections.map((section, index) => (
            <section className={styles.section} key={section.title}>
              <div className={styles.sectionKicker}><span>{String(index + (project ? 2 : 1)).padStart(2, "0")}</span> {section.kicker ?? (project ? "MY CONTRIBUTION" : "IN PROGRESS")}</div>
              <h2>{section.title}</h2>
              {section.description && <p className={styles.sectionDescription}>{section.description}</p>}
              <ul>{section.items.map((item) => <li key={item}><ArrowDownRight size={16} />{item}</li>)}</ul>
            </section>
          ))}
        </div>

        {content.data.planned && <section className={`${styles.section} ${styles.planned}`}>
          <div className={styles.sectionKicker}><span>03</span> NEXT / PLANNED</div>
          <h2>What is still ahead</h2>
          <p className={styles.sectionDescription}>These are target integrations and validation work, not completed production features.</p>
          <ul>{content.data.planned.map((item) => <li key={item}><ArrowUpRight size={16} />{item}</li>)}</ul>
        </section>}

        {project?.name === "MES POD Smart Factory" && <div className={styles.statusNote}>
          <span className={styles.statusDot} /> <p><strong>How to read this case study</strong> — The ERD and system flow describe the intended design. Order Platform and UCS are external dependencies; their end-to-end integrations are planned. The current AMR visualization consumes a separate simulator stream through a Next.js rewrite.</p>
        </div>}

        <footer className={styles.footerNav}>
          <Link href="/#projects"><ArrowLeft size={16} /> Back to selected projects</Link>
          <a href={`mailto:${cvData.email}`}>Discuss a project <ArrowUpRight size={16} /></a>
        </footer>
      </article>
    </main>
  );
}
