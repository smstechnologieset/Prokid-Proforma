import { PrismaClient } from "@prisma/client";

// cPanel/CloudLinux caps processes per account. Prisma's Rust engine starts one
// Tokio worker per CPU, which blows that budget on high-core shared servers.
// Keep the engine at 2 threads; it is plenty for this app's query volume.
process.env.TOKIO_WORKER_THREADS ??= "2";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
