import { ArrowUpRight, BookOpen, Box, CodeXml, Coffee, PawPrint, Play, Soup, Sparkles, Swords } from "lucide-react";
import type { Metadata } from "next";
import { Instrument_Serif, Sora } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { FaGithub, FaLinkedinIn } from "react-icons/fa6";
import { MdAlternateEmail } from "react-icons/md";

import { chapters } from "~/app/_components/room/chapters";
import { getHomeFacts } from "~/app/home/_components/home-facts";
import { VariantSwitcher } from "~/app/home/_components/variant-switcher";
import { keepsakeData, mottoData } from "~/data/home";
import { profileData, socialData } from "~/data/site";
import { K8S_LOGO, NEXT_LOGO, REACT_LOGO, THREEJS_LOGO } from "~/utils/logo";

import styles from "./_components/aurora.module.css";
import { CountUp } from "./_components/count-up";
import { SpotlightGrid } from "./_components/spotlight-grid";

const sans = Sora({ subsets: ["latin"], variable: "--font-aurora" });
const serif = Instrument_Serif({ weight: "400", style: ["italic"], subsets: ["latin"], variable: "--font-aurora-serif" });

export const metadata: Metadata = {
  title: "home | 3",
  description: `${profileData.name} — frosted glass over a moving aurora.`,
  robots: { index: false, follow: true },
};

const orbitOuter = [
  { label: "Code", icon: CodeXml },
  { label: "3D", icon: Box },
  { label: "Anime", icon: Swords },
  { label: "Corgi", icon: PawPrint },
  { label: "Coffee", icon: Coffee },
  { label: "Notes", icon: BookOpen },
];

const orbitInner = [REACT_LOGO, NEXT_LOGO, THREEJS_LOGO, K8S_LOGO];

const socialIcons = { GitHub: FaGithub, LinkedIn: FaLinkedinIn, Email: MdAlternateEmail } as const;

const AuroraHomePage = () => {
  const facts = getHomeFacts();
  const stats = [
    { value: facts.figures, label: "figures on the shelf" },
    { value: facts.series.length, label: "series" },
    { value: facts.notes, label: "notes written" },
    { value: facts.recipes.length, label: "recipes" },
    { value: 1, label: "very good corgi" },
  ];

  return (
    <div className={`${styles.page} ${sans.variable} ${serif.variable}`}>
      <div className={styles.aurora} aria-hidden="true"><i /><i /><i /><i /></div>

      <section className={styles.hero}>
        <div className={styles.heroText}>
          <p className={styles.pill}><Sparkles size={14} /><Link href="/home">home</Link> / 03 — Aurora Glass</p>
          <h1>
            Building <em>friendly</em> corners of the web.
          </h1>
          <p className={styles.lede}>
            I’m {profileData.name}, a {profileData.role.toLowerCase()} in Ho Chi Minh City. {mottoData.day} <span>{mottoData.night}</span>
          </p>
          <div className={styles.actions}>
            <Link href="/" className={styles.primary}>Walk into my 3D room<ArrowUpRight size={18} /></Link>
            <Link href="/about" className={styles.glassButton}>About me</Link>
          </div>
        </div>

        <div className={styles.orbit} aria-hidden="true">
          <div className={styles.ringOuter}>
            {orbitOuter.map(({ label, icon: Icon }, index) => (
              <span key={label} className={styles.planet} style={{ "--k": index, "--n": orbitOuter.length } as CSSProperties}>
                <span><Icon size={18} />{label}</span>
              </span>
            ))}
          </div>
          <div className={styles.ringInner}>
            {orbitInner.map((logo, index) => (
              <span key={logo} className={styles.moon} style={{ "--k": index, "--n": orbitInner.length } as CSSProperties}>
                <span><Image src={logo} alt="" width={26} height={26} /></span>
              </span>
            ))}
          </div>
          <div className={styles.avatar}>
            <Image src={profileData.avatar} alt="" width={220} height={220} priority />
          </div>
        </div>
      </section>

      <ul className={styles.stats}>
        {stats.map((stat) => (
          <li key={stat.label}>
            <CountUp value={stat.value} className={styles.statValue} />
            <span>{stat.label}</span>
          </li>
        ))}
      </ul>

      <SpotlightGrid className={styles.grid}>
        <Link href="/" className={`${styles.card} ${styles.roomCard}`} data-spotlight="">
          <Image src="/img/room/one-piece.webp" alt="" fill sizes="(min-width: 1024px) 66vw, 100vw" className={styles.roomImage} />
          <div className={styles.roomBody}>
            <p className={styles.label}><Play size={13} fill="currentColor" />The 3D room</p>
            <h2>A whole room, modelled in code.</h2>
            <p>No model files — the desk, the shelf, the posters and the corgi are built from boxes, spheres and shaders at runtime.</p>
            <ul className={styles.chips}>
              {chapters.slice(1).map((chapter) => <li key={chapter.id}>{chapter.label}</li>)}
            </ul>
          </div>
          <ArrowUpRight className={styles.cardArrow} size={22} />
        </Link>

        <article className={styles.card} data-spotlight="">
          <p className={styles.label}>The shelf</p>
          <h2>{facts.figures} figures</h2>
          <ul className={styles.series}>
            {facts.series.map((row) => (
              <li key={row.title} style={{ "--accent": row.accent } as CSSProperties}>
                <span>{row.title}</span><b>{row.count}</b>
              </li>
            ))}
          </ul>
        </article>

        <Link href="/blog" className={styles.card} data-spotlight="">
          <p className={styles.label}><BookOpen size={13} />Learning in public</p>
          <h2>Notes that grow into roadmaps.</h2>
          <ul className={styles.tracks}>
            {facts.tracks.map((track) => (
              <li key={track.href} style={{ "--progress": track.total ? track.done / track.total : 0 } as CSSProperties}>
                <span>{track.title}</span><small>{track.done}/{track.total}</small>
                <i />
              </li>
            ))}
          </ul>
          <ArrowUpRight className={styles.cardArrow} size={22} />
        </Link>

        <Link href="/recipes" className={styles.card} data-spotlight="">
          <p className={styles.label}><Soup size={13} />Kitchen notes</p>
          <h2>Food & coffee I actually make.</h2>
          <ul className={styles.list}>
            {facts.recipes.map((recipe) => (
              <li key={recipe.href}>{recipe.title}{recipe.minutes && <small>{recipe.minutes} min</small>}</li>
            ))}
          </ul>
          <ArrowUpRight className={styles.cardArrow} size={22} />
        </Link>

        <article className={styles.card} data-spotlight="">
          <p className={styles.label}><Sparkles size={13} />Keepsakes</p>
          <h2>Things I keep close.</h2>
          <ul className={styles.list}>
            {keepsakeData.map((item) => <li key={item.id}>{item.name}<small>{item.detail}</small></li>)}
          </ul>
        </article>

        <Link href="/demo" className={styles.card} data-spotlight="">
          <p className={styles.label}><Play size={13} />Demos</p>
          <h2>Things I built to learn.</h2>
          <ul className={styles.list}>
            {facts.demos.map((demo) => <li key={demo.href}>{demo.title}</li>)}
          </ul>
          <ArrowUpRight className={styles.cardArrow} size={22} />
        </Link>

        <article className={`${styles.card} ${styles.helloCard}`} data-spotlight="">
          <p className={styles.label}>Say hello</p>
          <h2>Got a website in mind — or a favourite figure?</h2>
          <ul className={styles.socials}>
            {socialData.map((item) => {
              const Icon = socialIcons[item.title as keyof typeof socialIcons] ?? ArrowUpRight;
              return (
                <li key={item.title}>
                  <a href={item.href} target={item.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer" className={styles.glassButton}>
                    <Icon />{item.title}
                  </a>
                </li>
              );
            })}
          </ul>
        </article>
      </SpotlightGrid>

      <section className={styles.closing}>
        <p className={styles.motto}>{mottoData.day}<br /><em>{mottoData.night}</em></p>
        <a href={`mailto:${profileData.email}`} className={styles.primary}>Say hi by email<ArrowUpRight size={18} /></a>
      </section>

      <VariantSwitcher current="3" />
    </div>
  );
};

export default AuroraHomePage;
