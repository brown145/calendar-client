/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    "@offline-calendar/domain",
    "@offline-calendar/data-local",
    "@offline-calendar/sync-polling",
    "@offline-calendar/shared",
  ],
};

module.exports = nextConfig;
