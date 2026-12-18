"use client";

import { ArrowUpRight, Shuffle } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

import styles from "../arcade.module.css";
import { PixelArt } from "../pixel-art";
import { figureSprite } from "../sprites";
import { useCharacterSelect } from "./hook";
import type { CharacterSelectProps } from "./type";

export const CharacterSelect = ({ roomHref }: CharacterSelectProps) => {
  const { index, figure, figures, rows, tiles, choose, onKeyDown, random } = useCharacterSelect();
  const sprite = figureSprite(figure.spec);

  return (
    <div className={styles.select}>
      <aside className={styles.preview} style={{ "--accent": figure.accent } as CSSProperties} aria-live="polite">
        <p className={styles.previewTag}>P1 SELECT</p>
        <div className={styles.stage} key={index}>
          <PixelArt rows={sprite.rows} palette={sprite.palette} className={styles.bigSprite} />
          <span className={styles.stageShadow} />
        </div>
        <p className={styles.previewCount}>№ {String(index + 1).padStart(2, "0")} / {figures.length}</p>
        <h3 className={styles.previewName}>{figure.name}</h3>
        <p className={styles.previewSeries}>{figure.series}</p>
        <p className={styles.previewSlot}>Shelf {figure.row + 1} · slot {figure.column + 1}</p>
        <div className={styles.previewActions}>
          <button type="button" className={styles.pixelButton} onClick={random}><Shuffle size={14} />Random</button>
          <Link href={roomHref} className={styles.pixelButton}>See it in 3D<ArrowUpRight size={14} /></Link>
        </div>
      </aside>

      <div className={styles.roster} role="group" aria-label="Figures on the shelf. Arrow keys move the cursor." onKeyDown={onKeyDown}>
        {rows.map((row, rowIndex) => (
          <div key={row.title} className={styles.rosterRow} style={{ "--accent": row.accent } as CSSProperties}>
            <p className={styles.rosterTitle}>{row.title}</p>
            <div className={styles.rosterTiles}>
              {figures.map((entry, entryIndex) => {
                if (entry.row !== rowIndex) return null;
                const tileSprite = figureSprite(entry.spec);
                const active = entryIndex === index;
                return (
                  <button
                    key={entry.name}
                    ref={(element) => { tiles.current[entryIndex] = element; }}
                    type="button"
                    className={styles.tile}
                    data-active={active}
                    aria-pressed={active}
                    aria-label={`${entry.name}, ${entry.series}`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => choose(entryIndex)}
                  >
                    <PixelArt rows={tileSprite.rows} palette={tileSprite.palette} className={styles.tileSprite} />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
