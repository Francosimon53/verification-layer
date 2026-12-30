import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // One privacy policy for everything vlayer runs, the scanner included. This app had its own,
  // and it said that our server never downloads a repository. Rescan does.
  redirects: async () => [
    { source: '/legal/privacy', destination: 'https://vlayer.app/privacy', permanent: false },
  ],
};

export default nextConfig;
