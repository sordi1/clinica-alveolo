/** @type {import('next').NextConfig} */
const staticExport = process.env.STATIC_EXPORT === "1";
export default {
  reactStrictMode: true,
  ...(staticExport ? { output: "export", trailingSlash: true, images: { unoptimized: true } } : {}),
};
