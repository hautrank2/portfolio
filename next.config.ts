import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // /about is hidden for now: send it (and the links still pointing at it) to the printable CV.
  // Temporary (307), so it is easy to bring back by deleting this block.
  async redirects() {
    return [{ source: "/about", destination: "/cv", permanent: false }];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
        port: "",
        pathname: "**",
      },
    ],
  },
};

export default nextConfig;
