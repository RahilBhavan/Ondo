/** @type {import('next').NextConfig} */
const nextConfig = {
  // Leave room for the 60s Blockscout pagination budget before weekly flows
  // fall back to their dated snapshot (src/lib/flowEvents.ts).
  staticPageGenerationTimeout: 120,
};

export default nextConfig;
