Live MCP URL: https://learn-mcp-step-01.suleman-giaic.workers.dev/mcp

## 1. What this is

A stateless remote MCP server on Cloudflare Workers with two tools (`greet` and `get_time`), built with `createMcpHandler` from `agents/mcp/server` and MCP SDK v2 (`@modelcontextprotocol/server@2.4.0`). No authentication yet.

## 2. How to run, test and deploy

```bash
# Install dependencies
npm install

# Type-check (runs wrangler types && tsc)
npm run typecheck

# Run local dev server at http://127.0.0.1:8787/mcp
npm run dev

# Run tests (Vitest with @cloudflare/vitest-pool-workers)
npm run test

# Deploy to Cloudflare Workers
npm run deploy
```

**MCP Inspector (Streamable HTTP):**
1. Run `npm run dev` (or `npx wrangler dev`)
2. Open the Inspector: `npx @modelcontextprotocol/inspector`
3. Select **Streamable HTTP** transport
4. Paste `http://127.0.0.1:8787/mcp` and click **Connect**
5. Use the **Tools** tab to call `greet` and `get_time`

## 3. Design notes

The handler (`createMcpHandler(createServer)`) is created once at module scope. Its factory `createServer()` builds a **new `McpServer` instance on every request**, registers both tools, and returns it. Nothing about a request is kept in module scope — no session, no shared state.

The concurrency test (`test/greet.concurrent.test.ts`) sends 20 concurrent `tools/call` requests to `greet` with different names and asserts each response contains its own name. This proves the design is stateless: each request gets its own `McpServer`, so there is no cross-request contamination. It does **not** prove anything about durability or persistence — `greet` keeps no state by design, so the test can only confirm isolation, not that a stateful server would fail.

## 4. Things I hit and how I fixed them

- **Vitest version pin:** `@cloudflare/vitest-pool-workers@0.23.0` requires Vitest `^4.1.0`, so `vitest` is pinned to `^4.1.0` (not 5.x). That package has since been renamed `@cloudflare/vitest-plugin` and no longer gets updates. I stayed on the old package to avoid a migration in the middle of this step, and it is a known item to revisit.
- **Vitest config import:** Must import `cloudflareTest` from `@cloudflare/vitest-pool-workers`, not `cloudflare`. See `vitest.config.ts`.
- **compatibility_date:** the README says to use today's date, but `wrangler.jsonc` sets `2026-08-22` because the local test runtime does not support newer dates and fails to start with one. The deployed Worker runs fine with this date.
- **Missing Host header:** The MCP handler rejects requests without a `Host` header (403 "Missing Host header"). The test explicitly sets `Host: example.com` and calls the real `src/index.ts` via the worker's `fetch` export.
- **Inspector resources/list and prompts/list:** Return errors because this server only offers tools — no resources or prompts are registered.
- **Invalid timezone handling:** `get_time` with an invalid IANA timezone returns a normal readable tool result (`Invalid timezone: ... Current UTC time: ...`), not an error flag. Returning `isError: true` would be a possible improvement.

## 5. Verification

- Tested locally (`wrangler dev`) and against the live URL in the MCP Inspector.
- Works in **claude.ai** (Plugins -> Add -> Add custom connector). The chat shows the tool call as "Loaded tools, used learn-mcp-step-01 integration".
- Works in **ChatGPT** as a custom MCP server (Plugins -> Add -> Add custom MCP server, with Authentication set to No authentication). The chat shows the tool call as "Greeted Suleman".
- Screenshots in this folder: `claude.png`, `chatgpt.png`, `chatgpt-plugin.png`, `claude-tool-call.png`.

## 6. Limits

- ChatGPT's free plan did not show the raw tool-call JSON in the UI.
- claude.ai's free plan allows only one custom connector; I swapped connectors to test both.
- My PC's Chrome could not open `workers.dev` URLs directly, but `curl`, the MCP Inspector, and both clients could reach the endpoint.