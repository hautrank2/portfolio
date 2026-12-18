import type { Metadata } from "next";

import { MotionStudy } from "./_components/motion-study";

export const metadata: Metadata = {
  title: "Motion study",
  description: "A scroll-driven, illustrated portfolio prototype for Hau Tran.",
  robots: { index: false, follow: false },
};

const RootTestPage = () => <MotionStudy />;

export default RootTestPage;
