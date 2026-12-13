import type { Metadata } from "next";
import { Pixelify_Sans, Silkscreen } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

import { getHomeFacts } from "~/app/home/_components/home-facts";
import { VariantSwitcher } from "~/app/home/_components/variant-switcher";
import { keepsakeData, mottoData } from "~/data/home";
import { profileData, socialData } from "~/data/site";

import styles from "./_components/arcade.module.css";
import { CharacterSelect } from "./_components/character-select";
import { PixelArt } from "./_components/pixel-art";
import { itemSprites } from "./_components/sprites";

const pixel = Silkscreen({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-arcade" });
const body = Pixelify_Sans({ subsets: ["latin"], variable: "--font-arcade-body" });

export const metadata: Metadata = {
  title: "home | 4",
  description: `${profileData.name} — press start: a character select for the 46 figures on my shelf.`,
  robots: { index: false, follow: true },
};

/** The next round number above a value: the "XP to next level" on each stat bar. */
const nextMilestone = (value: number) => [5, 10, 25, 50, 100, 150, 200, 300, 500, 1000].find((step) => step > value) ?? value;

const inventory = [
  ...keepsakeData.map((item) => ({ ...item, sprite: itemSprites[item.id] })),
  { id: "coffee", name: "Phin coffee", detail: "Restores focus. Best with condensed milk.", sprite: itemSprites.coffee },
  { id: "corgi", name: "Corgi", detail: "Companion. Follows your cursor, naps when ignored.", sprite: itemSprites.corgi },
];

const EMPTY_SLOTS = 2;

const ArcadeHomePage = () => {
  const facts = getHomeFacts();
  const stats = [
    { label: "Figures", value: facts.figures },
    { label: "Notes", value: facts.notes },
    { label: "Worlds", value: facts.series.length },
    { label: "Recipes", value: facts.recipes.length },
    { label: "Demos", value: facts.demos.length },
  ];

  return (
    <div className={`${styles.page} ${pixel.variable} ${body.variable}`}>
      <section className={styles.title}>
        <p className={styles.titleTop}><Link href="/home">Home</Link> / 04 — Player Select</p>
        <div className={styles.titleCenter}>
          <p className={styles.presents}>HTK2 Arcade presents</p>
          <h1 className={styles.logo}><span>Hau</span> <span>Tran</span></h1>
          <p className={styles.subtitle}>{profileData.role} · Saigon stage</p>
          <a href="#player" className={styles.pressStart}>▶ Press start</a>
          <p className={styles.credits}>1 player · {facts.figures} characters · {facts.series.length} worlds</p>
        </div>
        <span className={styles.coins} aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</span>
        <div className={styles.runner} aria-hidden="true">
          <PixelArt rows={itemSprites.corgi.rows} palette={itemSprites.corgi.palette} />
        </div>
        <div className={styles.ground} aria-hidden="true" />
      </section>

      <section id="player" className={styles.section}>
        <h2 className={styles.heading}><span>01</span>Player 1</h2>
        <div className={`${styles.panel} ${styles.player}`}>
          <div className={styles.portrait}>
            <Image src={profileData.avatar} alt={`${profileData.name}, pixelated`} width={32} height={32} />
            <span>LV. ∞</span>
          </div>
          <div className={styles.playerInfo}>
            <p className={styles.playerName}>{profileData.name}</p>
            <dl className={styles.facts}>
              <div><dt>Class</dt><dd>{profileData.role}</dd></div>
              <div><dt>Base</dt><dd>Ho Chi Minh City</dd></div>
              <div><dt>Day job</dt><dd>{mottoData.day}</dd></div>
              <div><dt>Night job</dt><dd>{mottoData.night}</dd></div>
              <div><dt>Companion</dt><dd>One corgi</dd></div>
            </dl>
          </div>
          <ul className={styles.stats}>
            {stats.map((stat) => {
              const max = nextMilestone(stat.value);
              return (
                <li key={stat.label} style={{ "--fill": stat.value / max } as CSSProperties}>
                  <span className={styles.statLabel}>{stat.label}</span>
                  <span className={styles.statBar} />
                  <span className={styles.statValue}>{stat.value}<small>/{max}</small></span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="select" className={styles.section}>
        <h2 className={styles.heading}><span>02</span>Select your character</h2>
        <p className={styles.hint}>{facts.figures} figures from my shelf — click one, or use ← ↑ → ↓</p>
        <CharacterSelect roomHref="/" />
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}><span>03</span>Quest log</h2>
        <div className={styles.quests}>
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Main quests</h3>
            <ul className={styles.questList}>
              {facts.tracks.map((track) => (
                <li key={track.href}>
                  <Link href={track.href}>{track.title}</Link>
                  <span className={styles.questBar} style={{ "--fill": track.total ? track.done / track.total : 0 } as CSSProperties} />
                  <small>{track.done}/{track.total} {track.done === track.total ? "· Complete" : "· In progress"}</small>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Side quests</h3>
            <ul className={styles.questList}>
              {[...facts.posts, ...facts.demos].map((quest) => (
                <li key={quest.href}>
                  <Link href={quest.href}>{quest.title}</Link>
                  <small className={styles.cleared}>★ Cleared</small>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Crafting</h3>
            <ul className={styles.questList}>
              {facts.recipes.map((recipe) => (
                <li key={recipe.href}>
                  <Link href={recipe.href}>{recipe.title}</Link>
                  <small>{recipe.category === "coffee" ? "Drink" : "Meal"}{recipe.minutes ? ` · ${recipe.minutes} min` : ""}</small>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}><span>04</span>Inventory</h2>
        <ul className={styles.inventory}>
          {inventory.map((item) => (
            <li key={item.id} className={styles.slot}>
              {item.sprite && <PixelArt rows={item.sprite.rows} palette={item.sprite.palette} className={styles.slotSprite} />}
              <span className={styles.slotName}>{item.name}</span>
              <span className={styles.slotDetail}>{item.detail}</span>
            </li>
          ))}
          {Array.from({ length: EMPTY_SLOTS }, (_, i) => (
            <li key={`empty-${i}`} className={`${styles.slot} ${styles.empty}`}>
              <span className={styles.slotName}>???</span>
              <span className={styles.slotDetail}>Not found yet.</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.continue}>
        <p className={styles.continueTitle}>Continue?</p>
        <p className={styles.countdown} aria-hidden="true"><span>9876543210</span></p>
        <div className={styles.buttons}>
          <Link href="/" className={styles.arcadeButton} data-key="A">Enter the 3D room</Link>
          <Link href="/about" className={styles.arcadeButton} data-key="B">About me</Link>
          <a href={`mailto:${profileData.email}`} className={styles.arcadeButton} data-key="Start">Say hi</a>
        </div>
        <p className={styles.socials}>
          {socialData.filter((item) => !item.href.startsWith("mailto:")).map((item) => (
            <a key={item.title} href={item.href} target="_blank" rel="noopener noreferrer">{item.title}</a>
          ))}
        </p>
      </section>

      <VariantSwitcher current="4" />
    </div>
  );
};

export default ArcadeHomePage;
