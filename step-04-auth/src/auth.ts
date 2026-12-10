import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";
import { organization } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";

export function createAuth(env: Env) {
  return betterAuth({
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    plugins: [
      jwt({ disableSettingJwtHeader: true }),
      organization(),
      mcp({
        loginPage: "/sign-in",
        consentPage: "/consent",
        resource: "http://localhost:8787/mcp",
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
      }),
    ],
  });
}
