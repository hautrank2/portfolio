import type { Metadata } from "next";

import { cvData } from "~/data/cv";

import { RootHeader } from "../_components/root-header";
import { wallTileData } from "./_components/tiles";
import { VideoWall } from "./_components/video-wall";
import styles from "./wall.module.css";

export const metadata: Metadata = {
  title: "root-2 | wall",
  description: `${cvData.name}, ${cvData.title}, on 32 channels.`,
  robots: { index: false, follow: false },
};

export default function WallPage() {
  return (
    <div className={styles.page}>
      <h1 className="sr-only">{cvData.name}, {cvData.title}</h1>
      <RootHeader />
      <VideoWall tiles={wallTileData} />
    </div>
  );
}
