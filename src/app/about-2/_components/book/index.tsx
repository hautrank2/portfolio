"use client";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookMarked,
  BookOpen,
  Briefcase,
  FileText,
  FolderGit2,
  Globe,
  GraduationCap,
  ListOrdered,
  type LucideIcon,
  Mail,
  MapPin,
  Phone,
  User,
  Wrench,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { FaGithub, FaLinkedinIn } from "react-icons/fa6";

import { TechIcon } from "~/app/about/_components/tech-icon";

import { useAboutBook } from "./hook";
import type { AboutBookProps, BookChapterId } from "./type";
import "./book.css";

const chapterIcons: Record<BookChapterId, LucideIcon> = {
  cover: BookMarked,
  contents: ListOrdered,
  about: User,
  education: GraduationCap,
  certifications: Award,
  skills: Wrench,
  experience: Briefcase,
  projects: FolderGit2,
  contact: Mail,
};

/** Icons the pages print, rendered once so the scene can rasterise their SVG. */
const pageIcons = [
  { key: "ui:mail", icon: <Mail />, tone: "accent" },
  { key: "ui:phone", icon: <Phone />, tone: "accent" },
  { key: "ui:map", icon: <MapPin />, tone: "accent" },
  { key: "ui:globe", icon: <Globe />, tone: "accent" },
  { key: "ui:file", icon: <FileText />, tone: "accent" },
  { key: "ui:github", icon: <FaGithub />, tone: "accent" },
  { key: "ui:linkedin", icon: <FaLinkedinIn />, tone: "accent" },
  { key: "ui:cap", icon: <GraduationCap strokeWidth={1.2} />, tone: "ink" },
  { key: "ui:award", icon: <Award strokeWidth={1.2} />, tone: "ink" },
  { key: "ui:briefcase", icon: <Briefcase strokeWidth={1.2} />, tone: "ink" },
];

/**
 * `/about` bound as a hardback. The pages are typeset onto canvases from the
 * same CV data and turned in Three.js; this component is the HTML around the
 * scene — the chapter dock, page count, zoom and the fallback.
 */
export const AboutBook = (props: AboutBookProps) => {
  const {
    containerRef, tooltipRef, iconsRef, status, view, specs, current, currentSpec, pageLabel,
    techNames, atStart, atEnd, goToChapter, step, toggleZoom,
  } = useAboutBook(props);
  const heading = currentSpec?.numeral ? `Chapter ${currentSpec.numeral} — ${currentSpec.label}` : currentSpec?.label ?? "Cover";

  return (
    <section className="book-home" data-zoomed={view.zoomed ? "true" : "false"} aria-label={`${props.cv.name} — the about page as a 3D book`}>
      <div className="book-stage">
        <div ref={containerRef} className="book-canvas" />
        <div ref={tooltipRef} className="book-tooltip" data-visible="false" aria-hidden="true" />
      </div>

      <div className="book-heading" key={current} aria-live="polite">
        <p className="book-eyebrow"><span />ABOUT · THE BOUND EDITION</p>
        <h2>{heading}</h2>
      </div>

      <div className="book-top-actions">
        <button type="button" onClick={toggleZoom} disabled={status !== "ready" || view.spread === 0} aria-pressed={view.zoomed} title={view.zoomed ? "Zoom out (Z)" : "Read closer (Z)"}>
          {view.zoomed ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
          <span>{view.zoomed ? "Zoom out" : "Read closer"}</span>
        </button>
        <Link href="/about">Web edition<ArrowUpRight size={14} /></Link>
      </div>

      {status === "loading" && <div className="book-loading" role="status"><span className="book-loader" /><span>Binding the pages…</span></div>}
      {status === "error" && (
        <div className="book-loading book-fallback" role="status">
          <BookOpen size={30} />
          <p>Your browser couldn’t open the 3D book.</p>
          <Link href="/about">Read the web edition<ArrowUpRight size={15} /></Link>
        </div>
      )}
      {status === "ready" && view.spread === 0 && (
        <button type="button" className="book-open" onClick={() => step(1)}>Open the book<ArrowRight size={16} /></button>
      )}

      <footer className="book-dock">
        <p className="book-hint">
          {view.zoomed ? "Move to read · scroll to zoom · double-click to leave" : "Click or drag a page to turn it"}
          <small>← → keys · scroll · double-click to zoom</small>
        </p>
        <nav className="book-chapters" aria-label="Chapters">
          {specs.map((spec) => {
            const Icon = chapterIcons[spec.id];
            const active = spec.id === current;
            return (
              <button key={spec.id} type="button" className={active ? "is-active" : ""} onClick={() => goToChapter(spec.id)} disabled={status !== "ready"} aria-current={active ? "page" : undefined} aria-label={spec.label} title={spec.label}>
                <Icon size={16} strokeWidth={1.6} />
                <span>{spec.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="book-steps">
          <span className="book-page-label">{pageLabel}</span>
          <button type="button" onClick={() => step(-1)} disabled={status !== "ready" || atStart} aria-label="Previous page"><ArrowLeft size={16} /></button>
          <button type="button" onClick={() => step(1)} disabled={status !== "ready" || atEnd} aria-label="Next page"><ArrowRight size={16} /></button>
        </div>
      </footer>

      <div ref={iconsRef} hidden aria-hidden="true">
        {pageIcons.map(({ key, icon, tone }) => <span key={key} data-icon={key} data-tone={tone}>{icon}</span>)}
        {techNames.map((name) => <span key={name} data-icon={`tech:${name}`}><TechIcon name={name} size={64} /></span>)}
      </div>
    </section>
  );
};
