"use client";

import styles from "./code-wall.module.css";
import { useCodeWall } from "./hook";
import type { CodeWallProps } from "./type";

export const CodeWall = ({ children }: CodeWallProps) => {
  const { trackRef, canvasRef, barRef, countRef, rubOut, lift, clear } = useCodeWall();

  return (
    <section ref={trackRef} className={styles.track} aria-label="Introduction">
      <div className={styles.stage} onPointerMove={rubOut} onPointerDown={rubOut} onPointerLeave={lift} onPointerUp={lift}>
        <div className={styles.under}>{children}</div>
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        <div ref={barRef} className={styles.bar}>
          <p aria-hidden="true"><span ref={countRef} className={styles.count}>10,000</span> lines to go</p>
          <button type="button" onClick={clear}>Delete them all</button>
        </div>
      </div>
    </section>
  );
};
