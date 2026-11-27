import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  webpack: (config) => {
    for (const rule of config.module.rules) {
      if (rule && typeof rule === "object" && Array.isArray(rule.oneOf)) {
        for (const oneOfRule of rule.oneOf) {
          if (
            oneOfRule &&
            oneOfRule.test instanceof RegExp &&
            oneOfRule.test.test("globals.css") &&
            Array.isArray(oneOfRule.use)
          ) {
            oneOfRule.use.push({
              loader: require.resolve("@tailwindcss/turbopack"),
            });
          }
        }
      }
    }
    return config;
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "pk.sapphireonline.pk", pathname: "/**" },
      { protocol: "https", hostname: "cdn.shopify.com", pathname: "/**" },
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "plus.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" },
      { protocol: "https", hostname: "lh3.googleusercontent.com", pathname: "/**" },
    ],
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000"],
    },
  },
  poweredByHeader: false,
  compress: true,
  reactStrictMode: true,
};

export default nextConfig;
