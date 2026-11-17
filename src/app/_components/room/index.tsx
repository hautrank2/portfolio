"use client";

import { ArrowDown, ArrowLeft, ArrowRight, BriefcaseBusiness, Code2, GraduationCap, House, Mail, Moon } from "lucide-react";

import { CircuitPattern } from "~/components/layouts/circuit-pattern";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { profileData } from "~/data/site";

import { chapters, detailDescriptions, detailTitles } from "./chapters";
import { RoomDetails } from "./details";
import { useRoom } from "./hook";
import "./room.css";

const chapterIcons = [House, BriefcaseBusiness, Code2, GraduationCap, Mail];

export const Room = () => {
  const { containerRef, status, active, chapter, selected, setSelected, goTo } = useRoom();
  return (
    <section className="room-home" data-chapter={chapter.id} data-popup={selected ? "open" : "closed"} aria-label="Hậu’s portfolio — an interactive room">
      <div className="room-atmosphere bg-grid" aria-hidden="true">
        <CircuitPattern className="circuit-pattern room-circuits" />
      </div>

      <div className="room-tour-heading" key={chapter.id}>
        <p className="room-eyebrow"><span />{chapter.subtitle}</p>
        {active === 0 ? (
          <>
            <h1><span>Hello, I’m</span><em>{profileData.name}.</em></h1>
            <p className="room-welcome">A {profileData.role.toLowerCase()} building friendly websites from {profileData.location}.</p>
            <button className="room-enter" onClick={() => goTo(1)}>Explore my work<ArrowDown size={16} /></button>
          </>
        ) : <h1 className="room-chapter-title">{chapter.title}</h1>}
      </div>

      <div className="room-stage">
        <div ref={containerRef} className="room-canvas" />
        {status === "loading" && <div className="room-loading" role="status"><span className="room-loader" /><span>Turning on the lights…</span></div>}
        {status === "error" && <div className="room-loading room-fallback" role="status"><Moon size={30} /><p>Your browser couldn’t open the 3D room.</p><p>Use the chapter buttons below to explore all my information.</p></div>}

      </div>

      {active === 0 && <div className="room-intro-note"><span className="room-note-coordinate">10.8231° N / 106.6297° E</span><p>Code by day.<br /><em>Side quests by night.</em></p></div>}

      <div className="room-tour-status" aria-live="polite"><span className="room-status-dot" />{status === "loading" ? "PREPARING YOUR VISIT" : `${String(active + 1).padStart(2, "0")} / ${String(chapters.length).padStart(2, "0")} — ${chapter.label.toUpperCase()}`}</div>
      <footer className="room-dock">
        <div className="room-scroll-hint"><span className="room-mouse"><i /></span><span>SCROLL TO EXPLORE<small>or use ← → / swipe</small></span></div>
        <nav className="room-chapters" aria-label="Room chapters">{chapters.map((item, index) => {
          const Icon = chapterIcons[index];
          return <button key={item.id} className={index === active ? "is-active" : ""} onClick={() => goTo(index)} aria-label={`View ${item.label}`} aria-current={index === active ? "step" : undefined}><span className="room-chapter-icon"><Icon size={17} strokeWidth={1.5} /></span><span>{item.label}</span></button>;
        })}</nav>
        <div className="room-step-buttons"><button onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous room angle"><ArrowLeft size={17} /></button><button onClick={() => goTo(active + 1)} disabled={active === chapters.length - 1} aria-label="Next room angle"><ArrowRight size={17} /></button></div>
      </footer>
      <div className="room-progress" aria-hidden="true"><span style={{ width: `${(active + 1) / chapters.length * 100}%` }} /></div>

      <Dialog modal={false} open={selected !== null} onOpenChange={open => { if (!open) setSelected(null); }}>
        <DialogContent className={`room-popup translate-x-0 translate-y-0 room-popup-${selected ?? "experience"}`} onOpenAutoFocus={event => event.preventDefault()} onInteractOutside={event => event.preventDefault()}>
          <div className="room-popup-art" aria-hidden="true" />
          <div className="room-popup-scroll">
            <DialogHeader><p className="room-popup-eyebrow">{chapter.subtitle}</p><DialogTitle>{selected ? detailTitles[selected] : profileData.name}</DialogTitle><DialogDescription>{selected ? detailDescriptions[selected] : "Welcome to my room"}</DialogDescription></DialogHeader>
            {selected && <RoomDetails selected={selected} />}
          </div>
          <div className="room-popup-footer"><span>HAU TRAN / PORTFOLIO</span><button onClick={() => goTo(active < chapters.length - 1 ? active + 1 : 0)}>{active < chapters.length - 1 ? "Next section" : "Back to the room"}<ArrowRight size={13} /></button></div>
        </DialogContent>
      </Dialog>
    </section>
  );
};
