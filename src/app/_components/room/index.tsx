"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Box, House, Lightbulb, LightbulbOff, Mail, Monitor, Moon, PawPrint, Sparkles, X } from "lucide-react";
import Link from "next/link";

import { CircuitPattern } from "~/components/layouts/circuit-pattern";
import { profileData } from "~/data/site";

import { chapters } from "./chapters";
import { figureList } from "./collection";
import { useRoom } from "./hook";
import "./room.css";

const chapterIcons = [House, Monitor, Box, Sparkles, PawPrint];

export const Room = () => {
  const { containerRef, tooltipRef, status, active, chapter, inspected, lightsOn, goTo, stepFigure, closeInspect, toggleLights } = useRoom();
  const figure = inspected === null ? null : figureList[inspected];
  return (
    <section className="room-home" data-chapter={chapter.id} data-inspecting={figure ? "true" : "false"} aria-label="Hau’s room — an interactive 3D scene">
      <div className="room-atmosphere bg-grid" aria-hidden="true">
        <CircuitPattern className="circuit-pattern room-circuits" />
      </div>

      {figure && inspected !== null ? (
        <aside className="room-inspect" key={inspected} aria-live="polite">
          <p className="room-eyebrow"><span />ON THE TURNTABLE · {String(inspected + 1).padStart(2, "0")} / {figureList.length}</p>
          <h2>{figure.name}</h2>
          <p className="room-inspect-series">{figure.series}</p>
          <p className="room-inspect-hint">Drag to spin it. Arrow keys pick the next figure, Esc puts it back.</p>
          <div className="room-inspect-buttons">
            <button onClick={() => stepFigure(-1)} aria-label="Previous figure"><ArrowLeft size={16} /></button>
            <button onClick={() => stepFigure(1)} aria-label="Next figure"><ArrowRight size={16} /></button>
            <button className="room-inspect-close" onClick={closeInspect}>Put it back<X size={14} /></button>
          </div>
        </aside>
      ) : (
        <div className="room-tour-heading" key={chapter.id}>
          <p className="room-eyebrow"><span />{chapter.subtitle}</p>
          {active === 0 ? (
            <>
              <h1><span>Hello, I’m</span><em>{profileData.name}.</em></h1>
              <p className="room-welcome">This is my room, and everything in it is modelled in code. Look around, then take a figure off the shelf.</p>
              <div className="room-actions">
                <button className="room-enter" onClick={() => goTo(1)}>Explore the room<ArrowDown size={16} /></button>
                <Link className="room-secondary" href="/about">About me<ArrowUpRight size={15} /></Link>
              </div>
            </>
          ) : (
            <>
              <h1 className="room-chapter-title">{chapter.title}</h1>
              <p className="room-chapter-caption">{chapter.caption}</p>
              <ul className="room-techniques" aria-label="Techniques used">
                {chapter.techniques.map(name => <li key={name}>{name}</li>)}
              </ul>
              {chapter.id === "corgi" && (
                <div className="room-actions">
                  <Link className="room-enter" href="/about">About me<ArrowUpRight size={16} /></Link>
                  <a className="room-secondary" href={`mailto:${profileData.email}`}><Mail size={15} />Say hello</a>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="room-stage">
        <div ref={containerRef} className="room-canvas" />
        <div ref={tooltipRef} className="room-tooltip" data-visible="false" aria-hidden="true" />
        {status === "loading" && <div className="room-loading" role="status"><span className="room-loader" /><span>Turning on the lights…</span></div>}
        {status === "error" && (
          <div className="room-loading room-fallback" role="status">
            <Moon size={30} />
            <p>Your browser couldn’t open the 3D room.</p>
            <Link className="room-secondary" href="/about">Read about me instead<ArrowUpRight size={15} /></Link>
          </div>
        )}
      </div>

      {active === 0 && !figure && <div className="room-intro-note"><span className="room-note-coordinate">10.8231° N / 106.6297° E</span><p>Code by day.<br /><em>Side quests by night.</em></p></div>}

      <div className="room-tour-status" aria-live="polite"><span className="room-status-dot" />{status === "loading" ? "PREPARING YOUR VISIT" : figure ? `ON THE TURNTABLE — ${figure.name.toUpperCase()}` : `${String(active + 1).padStart(2, "0")} / ${String(chapters.length).padStart(2, "0")} — ${chapter.label.toUpperCase()}`}</div>
      <footer className="room-dock">
        <div className="room-scroll-hint"><span className="room-mouse"><i /></span><span>SCROLL TO EXPLORE<small>or use ← → / swipe</small></span></div>
        <nav className="room-chapters" aria-label="Room chapters">{chapters.map((item, index) => {
          const Icon = chapterIcons[index];
          return <button key={item.id} className={index === active ? "is-active" : ""} onClick={() => goTo(index)} aria-label={`View ${item.label}`} aria-current={index === active ? "step" : undefined}><span className="room-chapter-icon"><Icon size={17} strokeWidth={1.5} /></span><span>{item.label}</span></button>;
        })}</nav>
        <div className="room-step-buttons"><button className="room-light-toggle" onClick={toggleLights} aria-pressed={!lightsOn} aria-label={lightsOn ? "Turn the room lights off (L)" : "Turn the room lights on (L)"} title={lightsOn ? "Lights off (L)" : "Lights on (L)"}>{lightsOn ? <Lightbulb size={16} /> : <LightbulbOff size={16} />}</button><button onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous room angle"><ArrowLeft size={17} /></button><button onClick={() => goTo(active + 1)} disabled={active === chapters.length - 1} aria-label="Next room angle"><ArrowRight size={17} /></button></div>
      </footer>
      <div className="room-progress" aria-hidden="true"><span style={{ width: `${(active + 1) / chapters.length * 100}%` }} /></div>
    </section>
  );
};
