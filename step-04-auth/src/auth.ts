import { betterAuth } from "better-auth";
import { jwt, organization, mcp } from "better-auth/plugins";

export function createAuth(env: Env) {
  return betterAuth({
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    emailAndPassword: { enabled: true },
    plugins: [
      jwt({ disableSettingJwtHeader: true }),
      organization(),
      mcp({ loginPage: "/sign-in" }),
    ],
  });
}