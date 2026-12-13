import type { CSSProperties } from "react";

import { collectionRows } from "~/app/_components/room/collection";

import styles from "./bento.module.css";

/** The room's shelf, one dot per figure: hair on top, face, outfit below. */
export const FigureDots = () => (
  <div className={styles.shelfRows}>
    {collectionRows.map((row) => (
      <div key={row.title} className={styles.shelfRow}>
        <span className={styles.shelfTitle} style={{ "--accent": row.accent } as CSSProperties}>{row.title}</span>
        <ul aria-label={row.title}>
          {row.figures.map((figure) => (
            <li
              key={figure.name}
              data-name={figure.name}
              title={figure.name}
              // Character colours, the same ones the 3D figures are built from.
              style={{ "--hair": figure.hair, "--skin": figure.skin ?? "oklch(0.86 0.06 60)", "--outfit": figure.outfit } as CSSProperties}
            >
              <span className="sr-only">{figure.name}</span>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </div>
);
