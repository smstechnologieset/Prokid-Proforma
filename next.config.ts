import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "@react-pdf/renderer", "nodemailer"],
  eslint: { ignoreDuringBuilds: true },
  // Shared cPanel hosting enforces a low process limit. One worker keeps the
  // static-generation step from spawning a process per CPU and failing EAGAIN.
  experimental: { cpus: 1, workerThreads: true },
};

export default nextConfig;
