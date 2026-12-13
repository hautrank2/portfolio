import { ArrowUpRight, Coffee, MapPin, Soup } from "lucide-react";
import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { FaGithub, FaLinkedinIn } from "react-icons/fa6";
import { MdAlternateEmail } from "react-icons/md";

import { getHomeFacts } from "~/app/home/_components/home-facts";
import { VariantSwitcher } from "~/app/home/_components/variant-switcher";
import { coordinatesData, keepsakeData, mottoData } from "~/data/home";
import { profileData, socialData } from "~/data/site";
import { K8S_LOGO } from "~/utils/logo";

import styles from "./_components/bento.module.css";
import { CorgiFace } from "./_components/corgi-face";
import { FigureDots } from "./_components/figure-dots";
import { SaigonClock } from "./_components/saigon-clock";

const display = Bricolage_Grotesque({ subsets: ["latin", "vietnamese"], variable: "--font-bento", axes: ["wdth", "opsz"] });

export const metadata: Metadata = {
  title: "home | 1",
  description: `${profileData.name} — a bento grid of everything in the room.`,
  robots: { index: false, follow: true },
};

const socialIcons: Record<string, ReactNode> = {
  GitHub: <FaGithub />,
  LinkedIn: <FaLinkedinIn />,
  Email: <MdAlternateEmail />,
};

const tile = (index: number) => ({ "--i": index }) as CSSProperties;

const BentoHomePage = () => {
  const facts = getHomeFacts();
  const track = facts.tracks[0];
  const progress = track && track.total > 0 ? track.done / track.total : 0;
  const series = facts.series.map((row) => row.title.split(" · ")[0].toUpperCase());

  return (
    <div className={`${styles.page} ${display.variable}`}>
      <div className={styles.topline}>
        <p><Link href="/home">home</Link> / 01 — Bento Pop</p>
        <p>Hover the tiles. Pet the corgi.</p>
      </div>

      <div className={styles.grid}>
        <section className={`${styles.tile} ${styles.hello}`} style={tile(0)}>
          <p className={styles.chip}><span className={styles.pulse} />{profileData.role} · Ho Chi Minh City</p>
          <h1>
            Hey, I’m <mark>Hau</mark>.
            <span>I build friendly, useful websites.</span>
          </h1>
          <p className={styles.lede}>{mottoData.day} {mottoData.night} Every tile here is something from my room.</p>
          <div className={styles.actions}>
            <Link href="/" className={styles.primary}>Walk into my 3D room<ArrowUpRight size={18} /></Link>
            <Link href="/about" className={styles.ghost}>About me</Link>
          </div>
          <div className={styles.badge} aria-hidden="true">
            <svg viewBox="0 0 120 120">
              <defs><path id="bento-badge-ring" d="M60,60 m-47,0 a47,47 0 1,1 94,0 a47,47 0 1,1 -94,0" /></defs>
              <text><textPath href="#bento-badge-ring" textLength="292" lengthAdjust="spacing">CODE BY DAY ✦ SIDE QUESTS BY NIGHT ✦</textPath></text>
            </svg>
            <Image src={profileData.avatar} alt="" width={160} height={160} priority />
          </div>
        </section>

        <section className={`${styles.tile} ${styles.night}`} style={tile(1)}>
          <SaigonClock />
        </section>

        <section className={`${styles.tile} ${styles.corgiTile}`} style={tile(2)}>
          <CorgiFace />
          <Link href="/" className={styles.corner}>It lives in the room<ArrowUpRight size={15} /></Link>
        </section>

        <section className={`${styles.tile} ${styles.gear}`} style={tile(3)}>
          <Image src="/img/room/luffy-gear-five.webp" alt="Gear Five artwork of Luffy, the poster on my wall" fill sizes="(min-width: 1024px) 50vw, 100vw" />
          <p className={styles.caption}><b>Gear 5</b> — split across five frames on my wall.</p>
        </section>

        <section className={`${styles.tile} ${styles.marquee}`} style={tile(4)} aria-label="Shelves in my collection">
          <div className={styles.marqueeTrack} aria-hidden="true">
            {[0, 1].map((copy) => (
              <span key={copy}>
                {series.map((name) => <span key={name}>{name}<i>✦</i></span>)}
                <span>{mottoData.day.toUpperCase()}<i>✦</i></span>
                <span>{mottoData.night.toUpperCase()}<i>✦</i></span>
              </span>
            ))}
          </div>
          <p className="sr-only">{facts.series.map((row) => row.title).join(", ")}</p>
        </section>

        <section className={`${styles.tile} ${styles.shelf}`} style={tile(5)}>
          <div className={styles.tileHead}>
            <h2>{facts.figures} figures, four draw calls.</h2>
            <p>{facts.series.length} series on the shelf. Hover a dot.</p>
          </div>
          <FigureDots />
        </section>

        <section className={`${styles.tile} ${styles.learn}`} style={tile(6)}>
          <p className={styles.label}>Now learning</p>
          {track ? (
            <>
              <div className={styles.ring} style={{ "--progress": progress } as CSSProperties}>
                <Image src={K8S_LOGO} alt="" width={44} height={44} />
              </div>
              <h2>{track.title}</h2>
              <p className={styles.small}>{track.done} of {track.total} notes written — the roadmap grows as I go.</p>
              <ul className={styles.sections}>
                {track.sections.slice(0, 6).map((section) => (
                  <li key={section.href} style={{ "--done": section.total ? section.done / section.total : 0 } as CSSProperties}>
                    <Link href={section.href}>{section.title}</Link>
                  </li>
                ))}
              </ul>
              <Link href={track.href} className={styles.corner}>Read the notes<ArrowUpRight size={15} /></Link>
            </>
          ) : (
            <Link href="/blog" className={styles.corner}>Read the blog<ArrowUpRight size={15} /></Link>
          )}
        </section>

        <section className={`${styles.tile} ${styles.keep}`} style={tile(7)}>
          <p className={styles.label}>Keepsakes</p>
          <ul className={styles.stickers}>
            {keepsakeData.map((item, index) => (
              <li key={item.id} title={item.detail} style={{ "--tilt": `${[-6, 4, -3, 7][index % 4]}deg` } as CSSProperties}>{item.name}</li>
            ))}
          </ul>
        </section>

        <section className={`${styles.tile} ${styles.kitchen}`} style={tile(8)}>
          <span className={styles.cup} aria-hidden="true"><Coffee size={34} strokeWidth={1.8} /><i /><i /><i /></span>
          <p className={styles.label}>From my kitchen</p>
          <ul className={styles.recipes}>
            {facts.recipes.map((recipe) => (
              <li key={recipe.href}>
                <Link href={recipe.href}>
                  {recipe.category === "coffee" ? <Coffee size={15} /> : <Soup size={15} />}
                  <span>{recipe.title}</span>
                  {recipe.minutes && <small>{recipe.minutes}′</small>}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${styles.tile} ${styles.map}`} style={tile(9)}>
          <svg className={styles.river} viewBox="0 0 200 140" preserveAspectRatio="none" aria-hidden="true">
            <path d="M-10 30 C 40 10, 60 70, 100 60 S 150 120, 210 100" />
          </svg>
          <span className={styles.pin} aria-hidden="true"><MapPin size={22} fill="currentColor" /></span>
          <p className={styles.label}>Based in</p>
          <h2>Ho Chi Minh City</h2>
          <p className={styles.coords}>{coordinatesData}</p>
        </section>

        <section className={`${styles.tile} ${styles.social}`} style={tile(10)}>
          <p className={styles.label}>Say hi</p>
          <ul>
            {socialData.map((item) => (
              <li key={item.title}>
                <a href={item.href} target={item.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">
                  {socialIcons[item.title]}<span>{item.title}</span><ArrowUpRight size={15} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <VariantSwitcher current="1" />
    </div>
  );
};

export default BentoHomePage;
