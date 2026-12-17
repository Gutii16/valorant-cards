import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

async function runMigrations(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run migrations. Configure .env.local first.");
  }

  const ssl = process.env.DATABASE_SSL === "true" ? "require" : false;
  const sql = postgres(databaseUrl, { max: 1, ssl });

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS public._schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");
    const files = (await fs.readdir(migrationsDir))
      .filter((f) => f.endsWith(".sql"))
      .sort((a, b) => a.localeCompare(b));

    const appliedRows = await sql<{ filename: string }[]>`
      SELECT filename FROM public._schema_migrations
    `;
    const applied = new Set(appliedRows.map((row) => row.filename));

    let executedCount = 0;
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`[skip] ${file}`);
        continue;
      }

      const filePath = path.join(migrationsDir, file);
      const content = await fs.readFile(filePath, "utf8");

      console.log(`[apply] ${file}...`);
      await sql.begin(async (tx) => {
        await tx.unsafe(content);
        await tx`INSERT INTO public._schema_migrations (filename) VALUES (${file})`;
      });
      executedCount += 1;
      console.log(`[done] ${file}`);
    }

    console.log(`Migrations complete. Applied ${executedCount} new migration(s).`);
  } finally {
    await sql.end();
  }
}

runMigrations().catch((error: unknown) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
