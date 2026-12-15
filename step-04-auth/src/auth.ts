import { betterAuth } from "better-auth";
import { jwt, organization, mcp } from "better-auth/plugins";

export function createAuth(env: Env) {
  return betterAuth({
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    emailAndPassword: { enabled: true },
    databaseHooks: {
      user: {
        create: {
          // First sign-up: give the user a personal company and make them its admin.
          after: async (user) => {
            const orgId = crypto.randomUUID();
            const now = new Date().toISOString();
            await env.DB.batch([
              env.DB
                .prepare('INSERT INTO "organization" ("id","name","slug","createdAt") VALUES (?1,?2,?3,?4)')
                .bind(orgId, `${user.name || "My"} company`, `${user.id}-personal`, now),
              env.DB
                .prepare('INSERT INTO "member" ("id","organizationId","userId","role","createdAt") VALUES (?1,?2,?3,?4,?5)')
                .bind(crypto.randomUUID(), orgId, user.id, "admin", now),
            ]);
          },
        },
      },
    },
    plugins: [
      jwt({ disableSettingJwtHeader: true }),
      organization(),
      mcp({ loginPage: "/sign-in", resource: `${env.BETTER_AUTH_URL}/mcp` }),
    ],
  });
}