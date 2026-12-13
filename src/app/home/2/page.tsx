import { ArrowDown, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { Anton, Instrument_Serif } from "next/font/google";
import Link from "next/link";
import type { CSSProperties } from "react";

import { getHomeFacts } from "~/app/home/_components/home-facts";
import { VariantSwitcher } from "~/app/home/_components/variant-switcher";
import { coordinatesData, mottoData } from "~/data/home";
import { profileData, socialData } from "~/data/site";

import { HoverGallery } from "./_components/hover-gallery";
import type { WallItemType } from "./_components/hover-gallery/type";
import styles from "./_components/poster.module.css";

const display = Anton({ weight: "400", subsets: ["latin", "vietnamese"], variable: "--font-poster" });
const serif = Instrument_Serif({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], variable: "--font-poster-serif" });

export const metadata: Metadata = {
  title: "home | 2",
  description: `${profileData.name} — a scrollable poster: giant type, marquees and the art on my walls.`,
  robots: { index: false, follow: true },
};

const wallItems: WallItemType[] = [
  { title: "Gear Five", meta: "Five frames · keepsakes wall", image: "/img/room/luffy-gear-five.webp", alt: "Luffy in Gear Five, grinning through white smoke" },
  { title: "Eren Yeager", meta: "Framed print · side wall", image: "/img/room/eren-yeager.webp", alt: "Portrait of Eren Yeager with tied-back hair" },
  { title: "Treasure Day", meta: "On the TV · One Piece", image: "/img/room/one-piece.webp", alt: "Luffy, Zoro and Sanji celebrating beside a treasure chest" },
  { title: "Poster Wall", meta: "Football & anime prints", image: "/img/room/posters.webp", alt: "A grid of football and anime posters" },
];

const Letters = ({ text, offset = 0 }: { text: string; offset?: number }) => (
  <>
    {text.split("").map((char, index) => (
      <span key={index} style={{ "--i": index + offset } as CSSProperties}>{char}</span>
    ))}
  </>
);

const Burst = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
    <path d="M50 0 L57 32 L85 15 L68 43 L100 50 L68 57 L85 85 L57 68 L50 100 L43 68 L15 85 L32 57 L0 50 L32 43 L15 15 L43 32 Z" />
  </svg>
);

const PosterHomePage = () => {
  const facts = getHomeFacts();
  const track = facts.tracks[0];
  const series = facts.series.map((row) => row.title.split(" · ")[0]);
  const rooms = ["The desk", "The shelf", "Keepsakes", "The corgi", "The kitchen", "The blog"];

  return (
    <div className={`${styles.page} ${display.variable} ${serif.variable}`}>
      <header className={styles.hero}>
        <div className={styles.metaRow}>
          <span><Link href="/home">home</Link> / 02 — Kinetic Poster</span>
          <span>{coordinatesData}</span>
          <span>{profileData.role}, Saigon</span>
        </div>

        <div className={styles.heroMiddle}>
          <p className={styles.intro}>
            A web developer who builds <em>friendly</em>, useful websites — and a room full of <em>side quests</em>.
          </p>
          <div className={styles.sticker} aria-hidden="true">
            <Burst className={styles.stickerBurst} />
            <span>{mottoData.day}<br />{mottoData.night}</span>
          </div>
        </div>

        <h1 className={styles.name} aria-label={profileData.name}>
          <span className={styles.first} aria-hidden="true"><Letters text="HAU" /></span>
          <span className={styles.last} aria-hidden="true"><Letters text="TRAN" offset={3} /></span>
        </h1>

        <a href="#walls" className={styles.scroll}>Scroll<ArrowDown size={16} /></a>
      </header>

      <div className={styles.bands} aria-hidden="true">
        <div className={`${styles.band} ${styles.bandBlue}`}>
          <div className={styles.track}>
            {[0, 1].map((copy) => <span key={copy}>{series.map((name) => <span key={name}>{name}<Burst className={styles.bandStar} /></span>)}</span>)}
          </div>
        </div>
        <div className={`${styles.band} ${styles.bandOrange}`}>
          <div className={`${styles.track} ${styles.reverse}`}>
            {[0, 1].map((copy) => <span key={copy}>{rooms.map((name) => <span key={name}>{name}<Burst className={styles.bandStar} /></span>)}</span>)}
          </div>
        </div>
      </div>

      <section className={styles.statement}>
        <p className={styles.index}><span>01</span>The room</p>
        <p className={styles.big}>
          Everything in my room is <mark>modelled in code</mark> — the desk, {facts.figures} figures, the posters, and a corgi that <mark>follows your cursor</mark> around the floor.
        </p>
        <Link href="/" className={styles.cta}>Walk into the 3D room<ArrowUpRight size={22} /></Link>
      </section>

      <section id="walls" className={styles.walls}>
        <p className={styles.index}><span>02</span>On my walls — hover a row</p>
        <HoverGallery items={wallItems} />
      </section>

      <section className={styles.shelf}>
        <p className={styles.index}><span>03</span>The shelf — {facts.figures} figures</p>
        <ul>
          {facts.series.map((row) => (
            <li key={row.title} style={{ "--accent": row.accent } as CSSProperties}>
              <span className={styles.seriesName}>{row.title}</span>
              <span className={styles.seriesCount}>{String(row.count).padStart(2, "0")}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.quests}>
        <p className={styles.index}><span>04</span>Side quests</p>
        <div className={styles.questGrid}>
          <Link href={track?.href ?? "/blog"} className={styles.quest}>
            <span className={styles.questNumber}>{facts.notes}</span>
            <span className={styles.questLabel}>notes written</span>
            <span className={styles.questText}>Learning in public. {track ? `${track.title} first — the roadmap grows one note at a time.` : "Notes that grow into roadmaps."}</span>
            <ArrowUpRight className={styles.questArrow} size={28} />
          </Link>
          <Link href="/recipes" className={styles.quest}>
            <span className={styles.questNumber}>{String(facts.recipes.length).padStart(2, "0")}</span>
            <span className={styles.questLabel}>recipes</span>
            <span className={styles.questText}>{facts.recipes.map((recipe) => recipe.title).join(" · ")}</span>
            <ArrowUpRight className={styles.questArrow} size={28} />
          </Link>
          <Link href="/demo" className={styles.quest}>
            <span className={styles.questNumber}>{String(facts.demos.length).padStart(2, "0")}</span>
            <span className={styles.questLabel}>demos</span>
            <span className={styles.questText}>{facts.demos.map((demo) => demo.title).join(" · ")}</span>
            <ArrowUpRight className={styles.questArrow} size={28} />
          </Link>
        </div>
      </section>

      <footer className={styles.outro}>
        <p className={styles.index}><span>05</span>Say hi</p>
        <a href={`mailto:${profileData.email}`} className={styles.sayHi}>
          Say hi<ArrowUpRight className={styles.sayArrow} />
        </a>
        <ul className={styles.socials}>
          {socialData.map((item) => (
            <li key={item.title}>
              <a href={item.href} target={item.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">
                {item.title}<span>{item.handle}</span>
              </a>
            </li>
          ))}
          <li><Link href="/about">About<span>the longer story</span></Link></li>
        </ul>
      </footer>

      <VariantSwitcher current="2" />
    </div>
  );
};

export default PosterHomePage;
