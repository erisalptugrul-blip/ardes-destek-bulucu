import "dotenv/config";
import { defineConfig } from "prisma/config";

// Neon'un havuz adresi ("-pooler") site içindir; tablo kurulumu doğrudan adresi ister. Aynı satırdan ikisi de çıkar.
const url = (process.env.DATABASE_URL ?? "").replace("-pooler.", ".");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed/index.ts",
  },
  datasource: {
    url,
  },
});
