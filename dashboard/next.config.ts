import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app is closed. Its database has been paused since October 2026, so nobody could sign up or
  // sign in. Every address leads to the scanner's page and nothing here runs, the API included.
  // To reopen it: docs/runbooks/2026-12-30-app-closed.md.
  redirects: async () => [
    { source: '/legal/privacy', destination: 'https://vlayer.app/privacy', permanent: false },
    { source: '/:path*', destination: 'https://vlayer.app/scanner', permanent: false },
  ],
};

export default nextConfig;
