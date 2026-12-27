// Static export: the same build serves GitHub Pages (sub-path) and the Android app (root).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
};
export default nextConfig;
