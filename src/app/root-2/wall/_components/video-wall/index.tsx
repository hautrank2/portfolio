"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "~/components/ui/dialog";

import { buildFont, stageFont } from "../../../fonts";
import { useCityClock, useVideoWall } from "./hook";
import type { VideoWallProps } from "./type";
import styles from "./video-wall.module.css";

const channel = (index: number) => String(index + 1).padStart(2, "0");

export const VideoWall = (props: VideoWallProps) => {
  const { tiles } = props;
  const { open, setOpen, step, onKeyDown, tile } = useVideoWall(props);
  const time = useCityClock();

  return (
    <>
      <ul className={styles.wall}>
        {tiles.map((item, index) => (
          <li key={item.id} style={{ gridArea: item.area }} data-wide={item.wide} data-tone={item.tone} className={styles.cell}>
            <button type="button" className={styles.tile} onClick={() => setOpen(index)}>
              {item.images.length > 0 && (
                <span className={styles.feed} data-count={Math.min(4, item.images.length)}>
                  {item.images.slice(0, 4).map((image, order) => (
                    <Image key={image.src} src={image.src} alt="" fill sizes="(max-width: 1023px) 100vw, 28vw" style={{ animationDelay: `${order * 4 - index * 0.7}s` }} />
                  ))}
                </span>
              )}
              <span className={styles.label}><span className={styles.channel}>{channel(index)}</span>{item.label}</span>
              {item.summary && <span className={styles.summary} data-long={item.summary.length > 50 && !item.wide}>{item.summary}</span>}
              {item.tone === "portrait" && <span className={styles.clock} suppressHydrationWarning>Ho Chi Minh City {time}</span>}
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        {tile && open !== null && (
          // The portal leaves the draft's layout, and the font variables with it.
          <DialogContent className={`${stageFont.variable} ${buildFont.variable} ${styles.monitor}`} onKeyDown={onKeyDown}>
            <div className={styles.scroll} key={tile.id}>
              {tile.images.length > 0 && (
                <div className={styles.pictures} data-tone={tile.tone}>
                  {tile.images.map((image) => (
                    <div key={image.src} className={styles.picture}>
                      <Image src={image.src} alt={image.alt} fill sizes="(max-width: 1023px) 100vw, 40rem" />
                    </div>
                  ))}
                </div>
              )}
              <div className={styles.body}>
                <DialogTitle className={styles.title}>{tile.title}</DialogTitle>
                <DialogDescription className="sr-only">Channel {open + 1} of {tiles.length}: {tile.label}</DialogDescription>
                {tile.detail}
              </div>
            </div>
            <div className={styles.controls}>
              <button type="button" onClick={() => step(-1)} aria-label="Previous channel"><ArrowLeft size={18} /></button>
              <span>{channel(open)} / {tiles.length}</span>
              <button type="button" onClick={() => step(1)} aria-label="Next channel"><ArrowRight size={18} /></button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
};
