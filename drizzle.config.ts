import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: [".env.local", ".env"], quiet: true });

// Migrations use the direct (unpooled) Neon connection. Fail with a clear message instead of `url: ''`.
const url = process.env.DATABASE_URL_UNPOOLED?.trim() || process.env.DATABASE_URL?.trim();
if (!url) {
  throw new Error(
    "DATABASE_URL_UNPOOLED is empty. Paste your Neon direct connection string into .env.local (Neon → Connect → turn pooling off), save the file, and run again.",
  );
}

export default defineConfig({
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url },
  strict: true,
});
