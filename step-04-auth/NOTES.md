https://learn-mcp-step-04.suleman-giaic.workers.dev/mcp

# Step 04: Authorization with Better Auth and D1

## What I built
The notes server from Steps 2 and 3, now behind OAuth sign-in. Better Auth 1.6.35 runs inside the Worker and keeps users, sessions, companies and OAuth tokens in Cloudflare D1. Notes stay in Workers KV, with every key prefixed by company and owner: `org:<orgId>:user:<userId>:note:<noteId>`. A new admin-only tool, `list_company_members`, shows a role check.

## How it works
- A request to `/mcp` without a token gets 401 and a `WWW-Authenticate` header that points to the discovery metadata:

        HTTP/1.1 401 Unauthorized
        WWW-Authenticate: Bearer resource_metadata="https://learn-mcp-step-04.suleman-giaic.workers.dev/api/auth/.well-known/oauth-protected-resource"
        {"jsonrpc":"2.0","error":{"code":-32000,"message":"Unauthorized: Authentication required", ...},"id":null}

- Claude and ChatGPT register themselves (dynamic client registration), open my sign-in page and receive a token. There is no consent screen.
- A first sign-up creates a personal company and makes the user its `admin`.
- After the token is verified, the server looks up the user's company and role in D1 on every request. They never come from a tool argument. Tools, resources and the prompt all use the same scoped key prefix.
- `list_company_members` checks the role in D1 on every call and returns a 403-style error for members.

## Decisions and deviations
- The company comes from the membership table (the user's first company), not from a token claim, because Better Auth 1.6.35 access tokens are opaque and carry no company.
- I first installed Better Auth 1.7.30. The Worker crashed at startup with `ZodLazy is not a constructor`, even with no plugins. Version 1.6.35 starts, but only if the auth module is imported normally: loading it with `await import("./auth")` crashed on 1.6.35 too. So the project pins 1.6.35 and imports auth at the top of `index.ts`.
- The migration is generated from the installed plugins and applied with Wrangler.

## Tests
32 tests: the 26 from Step 03 (now run as a signed-in test user) plus 6 new ones. They check: no token gives 401, an invalid token gives 401, a user with no company gets 403, one user cannot list, read or delete another user's note (tools and resources), two users in one company still only see their own notes, and a member gets a 403 from `list_company_members` while an admin only sees their own company.

## Evidence
- `claude-connector.png`: the connector is connected and lists five tools.
- `claude.png`: creating two notes in Claude, with the tool-call lines visible.
- `chatgpt.png`: ChatGPT lists the same notes.
- `chatgpt-summary.png`: ChatGPT summarizes both notes.
- `claude-members.png` and `chatgpt-members.png`: the admin-only `list_company_members` tool in each app (email and user ID hidden).

## Limits I know about
- Both apps were signed in as the same account, so the screenshots do not show two users apart. That is covered by the automated tests.
- I did not test the `summarize_notes` prompt from the + menu in Step 04. In both apps the assistant summarized the notes by calling the tools directly.
- The sign-in page is plain forms. The connection cookie lasts 10 minutes, so a sign-up submitted later creates the account but ends on a JSON page, and the client has to reconnect.

## AI assistance
I used AI assistance (Claude, Kilo Code) to build and debug this step. I ran the tests and the live checks myself.