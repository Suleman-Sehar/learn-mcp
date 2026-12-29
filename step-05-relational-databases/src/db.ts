import { Client } from "pg";

// Runs one unit of work on its own Postgres connection, then closes it.
// Workers cannot keep a connection between requests, so every request connects, works and ends.
export async function withDb<T>(env: Env, work: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: env.DATABASE_URL });
  // Without this listener, a dropped connection becomes an unhandled error that crashes the request.
  db.on("error", (e) => console.error("postgres client error:", e.message));
  await db.connect();
  try {
    return await work(db);
  } finally {
    await db.end().catch(() => {});
  }
}
