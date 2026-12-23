import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import { ImageGroup, PreviewImage } from "~/components/ui/image-preview";
import type { ProjectImageModel } from "~/types";
import styles from "../home-glass.module.css";

export type ProjectMediaProps = {
  /** Fills the frame when the project has no image yet. */
  icon: LucideIcon;
  /** The first image is the cover; the rest are thumbnails over it. */
  images?: ProjectImageModel[];
};

export const ProjectMedia = ({ icon: Icon, images = [] }: ProjectMediaProps) => {
  const [cover, ...more] = images;
  if (!cover) {
    return (
      <div className={`${styles.projectMedia} ${styles.projectMediaEmpty}`} aria-hidden="true">
        <span className={styles.projectIcon}><Icon size={19} /></span>
      </div>
    );
  }
  return (
    <div className={styles.projectMedia}>
      <ImageGroup>
        <PreviewImage src={cover.src} alt={cover.alt} className="h-full">
          <Image src={cover.src} alt={cover.alt} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw" className="object-cover object-left-top" />
        </PreviewImage>
        {more.length > 0 && (
          <div className={styles.projectThumbs}>
            {more.map((image) => (
              // The zoom badge of PreviewImage is as large as the thumbnail, so it is hidden here.
              <PreviewImage key={image.src} src={image.src} alt={image.alt} className={`${styles.projectThumb} [&>span]:hidden`}>
                <Image src={image.src} alt="" fill sizes="64px" className="object-cover object-left-top" />
              </PreviewImage>
            ))}
          </div>
        )}
      </ImageGroup>
    </div>
  );
};
