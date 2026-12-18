"use client";

import Image from "next/image";
import { usePandaPointer } from "./hook";
import styles from "./panda-pointer.module.css";

export const PandaPointer = ({ src, alt, motion = true }: { src: string; alt: string; motion?: boolean }) => {
  const { imageRef, canvasRef, wrapperRef } = usePandaPointer(motion);
  return (
    <span ref={wrapperRef} className={styles.render}>
      <Image ref={imageRef} className={styles.image} src={src} alt={alt} fill priority sizes="(max-width: 700px) 80vw, (max-width: 1023px) 40vw, 360px" />
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
    </span>
  );
};
