// Applies the numbered SQL files in db/migrations/ once each, in order, and records which ones ran.
//
//   npm run db:status    show which migrations are applied and which are pending
//   npm run db:migrate   apply the pending ones
//
// The connection string comes from the DATABASE_URL environment variable, or from DATABASE_URL in
// the git-ignored .dev.vars file. Point it at your Neon dev branch first, never at a branch you
// care about until the migrations have passed there.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";

const stepDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(stepDir, "db", "migrations");
const statusOnly = process.argv.includes("--status");

function fromDevVars(name) {
  const file = join(stepDir, ".dev.vars");
  if (!existsSync(file)) return undefined;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && m[1] === name) return m[2].replace(/^["']|["']$/g, "");
  }
  return undefined;
}

const url = process.env.DATABASE_URL ?? fromDevVars("DATABASE_URL");
if (!url || url.includes("USER:PASSWORD@HOST")) {
  console.error("DATABASE_URL is missing or still the placeholder. Put your Neon dev branch connection string in .dev.vars.");
  process.exit(1);
}
const target = new URL(url);
console.log(`Database: ${target.hostname}${target.pathname}`);

const files = readdirSync(migrationsDir).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
const sums = Object.fromEntries(
  files.map((f) => [f, createHash("sha256").update(readFileSync(join(migrationsDir, f), "utf8")).digest("hex")])
);

const client = new pg.Client({ connectionString: url });
client.on("error", (e) => console.error("postgres connection error:", e.message));
await client.connect();

try {
  await client.query(
    `CREATE TABLE IF NOT EXISTS public.schema_migrations (
       filename   text PRIMARY KEY,
       checksum   text NOT NULL,
       applied_at timestamptz NOT NULL DEFAULT now()
     )`
  );
  const applied = new Map(
    (await client.query("SELECT filename, checksum FROM public.schema_migrations")).rows.map((r) => [r.filename, r.checksum])
  );

  // An applied migration must never be edited: other databases already ran the old text.
  for (const [name, sum] of applied) {
    if (sums[name] && sums[name] !== sum) {
      console.error(`${name} was applied earlier but its file has changed. Never edit an applied migration: add a new numbered one instead.`);
      process.exitCode = 1;
      throw new Error("checksum mismatch");
    }
  }

  const pending = files.filter((f) => !applied.has(f));
  for (const f of files) console.log(`${applied.has(f) ? "applied " : "pending "} ${f}`);
  if (statusOnly) {
    console.log(`${pending.length} pending`);
  } else if (pending.length === 0) {
    console.log("Nothing to apply.");
  } else {
    for (const f of pending) {
      const sql = readFileSync(join(migrationsDir, f), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO public.schema_migrations (filename, checksum) VALUES ($1, $2)", [f, sums[f]]);
        await client.query("COMMIT");
        console.log(`applied now: ${f}`);
      } catch (e) {
        await client.query("ROLLBACK");
        console.error(`FAILED ${f}: ${e.message}. Rolled back; nothing from this file was kept.`);
        process.exitCode = 1;
        throw e;
      }
    }
  }
} catch (e) {
  if (!process.exitCode) process.exitCode = 1;
} finally {
  await client.end();
}
