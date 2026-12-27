import type { NextConfig } from "next";
const config: NextConfig = {
  output: "export",
  distDir: "release",
  devIndicators: false,
  reactStrictMode: true,
};
export default config;
