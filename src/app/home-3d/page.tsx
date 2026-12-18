import type { Metadata } from "next";
import { Room } from "../_components/room";

export const metadata: Metadata = {
  title: "3D room",
  description: "An interactive 3D room built in code.",
  robots: { index: false, follow: false },
};

export default function Home3DPage() {
  return <Room />;
}
