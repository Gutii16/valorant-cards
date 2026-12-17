import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

async function runSeed(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run seed. Configure .env.local first.");
  }

  const ssl = process.env.DATABASE_SSL === "true" ? "require" : false;
  const sql = postgres(databaseUrl, { max: 1, ssl });

  try {
    const seedPath = path.resolve(process.cwd(), "supabase/seed.sql");
    const content = await fs.readFile(seedPath, "utf8");

    console.log("[seed] Applying supabase/seed.sql...");
    await sql.begin(async (tx) => {
      await tx.unsafe(content);
    });
    console.log("[seed] Seed applied successfully.");
  } finally {
    await sql.end();
  }
}

runSeed().catch((error: unknown) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
