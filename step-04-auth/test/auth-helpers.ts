import { env as workerEnv } from "cloudflare:workers";
import migrationSql from "../migrations/0001_better_auth.sql?raw";

export const authState = { defaultToken: "" };

// Creates the auth tables in the test database (safe to run more than once).
export async function setupAuthDb() {
  const statements = migrationSql.split(";").map((x) => x.trim()).filter(Boolean);
  for (const sql of statements) {
    try {
      await workerEnv.DB.prepare(sql).run();
    } catch (e) {
      if (!String(e).includes("already exists")) throw e;
    }
  }
}

// Signs a test user in the way the server checks them: a real row in oauthAccessToken.
// There is no bypass in the production code.
export async function makeUser(opts: { label: string; role?: "admin" | "member"; orgId?: string; noCompany?: boolean }) {
  const db = workerEnv.DB;
  const now = new Date().toISOString();
  const later = new Date(Date.now() + 3600_000).toISOString();
  const userId = crypto.randomUUID();
  const orgId = opts.orgId ?? crypto.randomUUID();
  const token = `test-token-${crypto.randomUUID()}`;
  const statements = [
    db.prepare('INSERT OR IGNORE INTO "oauthApplication" ("id","name","clientId","redirectUrls","type","createdAt","updatedAt") VALUES (?1,?2,?3,?4,?5,?6,?7)')
      .bind("test-app", "test app", "test-client", "http://localhost/cb", "public", now, now),
    db.prepare('INSERT INTO "user" ("id","name","email","emailVerified","createdAt","updatedAt") VALUES (?1,?2,?3,0,?4,?4)')
      .bind(userId, opts.label, `${opts.label}-${userId}@example.com`, now),
  ];
  if (!opts.noCompany) {
    if (!opts.orgId) {
      statements.push(
        db.prepare('INSERT INTO "organization" ("id","name","slug","createdAt") VALUES (?1,?2,?3,?4)')
          .bind(orgId, `${opts.label} company`, `${orgId}-test`, now)
      );
    }
    statements.push(
      db.prepare('INSERT INTO "member" ("id","organizationId","userId","role","createdAt") VALUES (?1,?2,?3,?4,?5)')
        .bind(crypto.randomUUID(), orgId, userId, opts.role ?? "admin", now)
    );
  }
  statements.push(
    db.prepare('INSERT INTO "oauthAccessToken" ("id","accessToken","refreshToken","accessTokenExpiresAt","refreshTokenExpiresAt","clientId","userId","scopes","createdAt","updatedAt") VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?9)')
      .bind(crypto.randomUUID(), token, `refresh-${token}`, later, later, "test-client", userId, "openid", now)
  );
  await db.batch(statements);
  return { userId, orgId, token };
}