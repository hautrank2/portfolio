import type { Metadata } from "next";

import { AvatarStudio } from "./_components/avatar-studio";

export const metadata: Metadata = {
  title: "3D Model",
  description: "Hidden 3D portrait and full-body avatar study.",
  robots: { index: false, follow: false },
};

const HiddenModelPage = () => <AvatarStudio modelUrl="/models/hau-avatar-v1.glb" />;

export default HiddenModelPage;
