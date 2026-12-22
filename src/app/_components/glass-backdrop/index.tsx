import type { CSSProperties } from "react";
import styles from "./glass-backdrop.module.css";
import { PointerGlow } from "./pointer-glow";

// Near bubbles are big, sharp and quick; far ones small, soft and slow — that gap reads as depth.
const depthBands = [
  { size: 18, spread: 12, duration: 18, alpha: 0.75, blur: 0 },
  { size: 10, spread: 6, duration: 26, alpha: 0.55, blur: 0.6 },
  { size: 5, spread: 3, duration: 36, alpha: 0.4, blur: 1.2 },
] as const;

// Low-discrepancy steps (plastic / golden ratio) spread the bubbles evenly and place them the
// same way on every build, which Math.random would not.
const bubbles = Array.from({ length: 18 }, (_, index) => {
  const band = depthBands[index % depthBands.length] ?? depthBands[0];
  const spot = (0.5 + index * 0.7548777) % 1;
  const phase = (0.5 + index * 0.5698403) % 1;
  const offset = (0.5 + index * 0.618034) % 1;
  const duration = band.duration + phase * 8;
  return {
    id: index,
    style: {
      "--x": `${(3 + spot * 94).toFixed(2)}%`,
      "--size": `${(band.size + phase * band.spread).toFixed(1)}px`,
      "--dur": `${duration.toFixed(1)}s`,
      "--delay": `${(-offset * duration).toFixed(1)}s`,
      "--sway": `${(8 + phase * 20).toFixed(1)}px`,
      "--alpha": band.alpha,
      "--blur": `${band.blur}px`,
    } as CSSProperties,
  };
});

/**
 * The home page's moving backdrop: aurora light drifting behind the glass cards, bubbles rising
 * through it, and a soft light under the pointer. It sits in a viewport-sized sticky layer so the
 * motion stays on screen however long the page is.
 */
export const GlassBackdrop = () => (
  <div className={styles.backdrop} aria-hidden="true">
    <div className={styles.viewport}>
      <span className={`${styles.blob} ${styles.blobViolet}`} />
      <span className={`${styles.blob} ${styles.blobBlue}`} />
      <span className={`${styles.blob} ${styles.blobMagenta}`} />
      <span className={`${styles.blob} ${styles.blobTeal}`} />
      <PointerGlow className={styles.glow} />
      <div className={styles.bubbles}>
        {bubbles.map((bubble) => <span key={bubble.id} className={styles.bubble} style={bubble.style} />)}
      </div>
    </div>
  </div>
);
