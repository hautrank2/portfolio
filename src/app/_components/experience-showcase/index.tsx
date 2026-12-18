import { ArrowUpRight, Camera } from "lucide-react";
import Image from "next/image";
import { ImageGroup, PreviewImage } from "~/components/ui/image-preview";
import { Reveal } from "~/components/ui/reveal";
import type { CvExperienceModel, ExperiencePhotoModel } from "~/types";
import styles from "./experience-showcase.module.css";

export type ExperienceShowcaseItem = CvExperienceModel & {
  /** The company's website; the heading links to it when set. */
  href?: string;
  photos: ExperiencePhotoModel[];
};

export type ExperienceShowcaseProps = {
  experiences: ExperienceShowcaseItem[];
};

const photoSizes = "(min-width: 701px) 16rem, 72vw";

const photoCount = (photos: ExperiencePhotoModel[]) =>
  photos.reduce((total, photo) => total + 1 + (photo.stack?.length ?? 0), 0);

/**
 * One polaroid. A photo with a `stack` becomes a pile: the cover on top and the
 * other shots behind it, showing only their edges. The pile has its own image
 * group, so opening it pages through that moment's shots only.
 */
const Polaroid = ({ photo }: { photo: ExperiencePhotoModel }) => {
  const stack = photo.stack ?? [];
  const total = stack.length + 1;

  const content = (
    <figure className={styles.polaroid} data-stack={stack.length > 0 || undefined}>
      {/* The cover comes first in the DOM so the viewer opens on it. */}
      <div className={styles.paper}>
        <PreviewImage src={photo.imageUrl} alt={photo.title} className={styles.polaroidPhoto}>
          <Image src={photo.imageUrl} alt={photo.title} fill sizes={photoSizes} className={styles.photoImage} />
        </PreviewImage>
        <figcaption>
          <span className={styles.photoTitle}>{photo.title}</span>
          <span className={styles.photoDate}>
            {photo.description}
            {stack.length > 0 && <span className={styles.stackCount}>{total} photos</span>}
          </span>
        </figcaption>
      </div>
      {stack.map((src, index) => {
        const alt = `${photo.title} (${index + 2}/${total})`;
        return (
          <div key={src} className={styles.sheet}>
            <PreviewImage src={src} alt={alt} className={styles.polaroidPhoto}>
              <Image src={src} alt={alt} fill sizes={photoSizes} className={styles.photoImage} />
            </PreviewImage>
          </div>
        );
      })}
    </figure>
  );

  return stack.length > 0 ? <ImageGroup>{content}</ImageGroup> : content;
};

/** The home page's Experience: one glass card per job, its highlights and the team photos from it. */
export const ExperienceShowcase = ({ experiences }: ExperienceShowcaseProps) => (
  <div className={styles.list}>
    {experiences.map((experience) => {
      // "VNTT - Vietnam Technology & Telecommunication JSC" → a short mark and the full name.
      const [shortName = "", ...rest] = experience.company.split(" - ");
      const fullName = rest.join(" - ");
      const highlights = experience.highlights.map((item) => item.trim()).filter(Boolean);
      const current = /present/i.test(experience.period);

      return (
        <article key={experience.company} className={styles.job}>
          <Reveal className={styles.head}>
            <span className={styles.mark} aria-hidden>
              {shortName.length <= 5 ? shortName : shortName.charAt(0)}
            </span>
            <div className={styles.headText}>
              <p className={styles.period}>
                {current && <span className={styles.live} aria-hidden />}
                {experience.period}
              </p>
              <h3>
                {experience.href ? (
                  <a href={experience.href} target="_blank" rel="noopener noreferrer" className={styles.companyLink}>
                    {shortName}
                    <ArrowUpRight size={18} aria-hidden />
                  </a>
                ) : (
                  shortName
                )}
                {fullName && <span> · {fullName}</span>}
              </h3>
              <p className={styles.role}>{experience.role}</p>
            </div>
            {experience.note.trim() && <span className={styles.note}>{experience.note}</span>}
          </Reveal>

          <ol className={styles.highlights}>
            {highlights.map((item, index) => (
              <li key={item}>
                <Reveal delay={index * 70} className={styles.highlight}>
                  <span className={styles.highlightIndex}>{String(index + 1).padStart(2, "0")}</span>
                  <p>{item}</p>
                </Reveal>
              </li>
            ))}
          </ol>

          {experience.photos.length > 0 && (
            <Reveal className={styles.moments}>
              <p className={styles.momentsLabel}>
                <Camera size={15} aria-hidden />
                Moments at {shortName}
                <span>{photoCount(experience.photos)} photos</span>
              </p>
              <ImageGroup>
                {/* Polaroids pinned to a board: the CSS tilts each one a little differently. */}
                <div className={styles.board}>
                  {experience.photos.map((photo) => (
                    <Polaroid key={photo.imageUrl} photo={photo} />
                  ))}
                </div>
              </ImageGroup>
            </Reveal>
          )}
        </article>
      );
    })}
  </div>
);
