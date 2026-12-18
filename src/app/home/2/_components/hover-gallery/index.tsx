"use client";

import Image from "next/image";

import styles from "../poster.module.css";
import { useHoverGallery } from "./hook";
import type { HoverGalleryProps } from "./type";

export const HoverGallery = ({ items }: HoverGalleryProps) => {
  const { active, previewRef, follow, show, hide } = useHoverGallery();
  return (
    <div className={styles.gallery} onPointerMove={follow} onPointerLeave={hide} data-active={active !== null}>
      <ol className={styles.wallList}>
        {items.map((item, index) => (
          <li key={item.title} onPointerEnter={() => show(index)} data-current={active === index}>
            <span className={styles.wallIndex}>{String(index + 1).padStart(2, "0")}</span>
            <span className={styles.wallTitle}>{item.title}</span>
            <span className={styles.wallMeta}>{item.meta}</span>
            {/* Touch screens have no hover: they get the picture inline instead. */}
            <span className={styles.wallThumb}>
              <Image src={item.image} alt={item.alt} fill sizes="40vw" />
            </span>
          </li>
        ))}
      </ol>
      <div ref={previewRef} className={styles.preview} aria-hidden="true">
        {items.map((item, index) => (
          <Image key={item.image} src={item.image} alt="" fill sizes="360px" data-shown={active === index} />
        ))}
      </div>
    </div>
  );
};
