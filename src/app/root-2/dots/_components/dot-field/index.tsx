"use client";

import styles from "./dot-field.module.css";
import { useDotField } from "./hook";
import type { DotFieldProps } from "./type";

export const DotField = (props: DotFieldProps) => {
  const { rootRef, canvasRef, active, push, release } = useDotField(props);

  return (
    <div ref={rootRef} className={styles.root}>
      <div className={styles.stage}>
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" onPointerMove={push} onPointerLeave={release} />
        <p className={styles.caption}>{props.chapters[active]?.caption}</p>
      </div>
      <div className={styles.chapters}>
        {props.chapters.map((chapter, index) => (
          <section key={chapter.id} id={chapter.id} data-chapter={index} className={styles.chapter}>
            {chapter.content}
          </section>
        ))}
      </div>
    </div>
  );
};
