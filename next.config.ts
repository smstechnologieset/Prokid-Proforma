import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "@react-pdf/renderer", "nodemailer"],
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
