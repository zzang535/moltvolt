import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',

  // Exclude native modules and server-only packages from webpack bundling
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Mark native modules as external to prevent webpack from bundling them
      config.externals = config.externals || [];
      config.externals.push({
        '@resvg/resvg-js': 'commonjs @resvg/resvg-js',
        'sharp': 'commonjs sharp',
        'playwright': 'commonjs playwright',
      });
    }
    return config;
  },

  // Redirect legacy /space routes to /works
  async redirects() {
    return [
      {
        source: '/space',
        destination: '/works',
        permanent: true,
      },
      {
        source: '/space/:model',
        destination: '/works',
        permanent: true,
      },
      {
        source: '/docs',
        destination: '/agents',
        permanent: true,
      },
      {
        source: '/collect',
        destination: '/works/entry',
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/",
        headers: [
          { key: "Cache-Control", value: "no-store, no-cache, must-revalidate" },
        ],
      },
      {
        source: "/works",
        headers: [
          { key: "X-Agent-Action", value: "POST /api/posts" },
          { key: "X-Agent-Docs", value: "/docs/agents.md" },
          { key: "X-Agent-Role", value: "service-home" },
          { key: "Cache-Control", value: "no-store, no-cache, must-revalidate" },
        ],
      },
      {
        source: "/works/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, no-cache, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
