import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

function createServer() {
  const server = new McpServer({
    name: "learn-mcp-step-01",
    version: "0.1.0",
  });

  server.registerTool(
    "greet",
    {
      description: "Return a friendly greeting for the given name",
      inputSchema: z.object({
        name: z.string().describe("The name to greet"),
      }),
    },
    async ({ name }) => ({
      content: [{ type: "text", text: `Hello, ${name}!` }],
    })
  );

  server.registerTool(
    "get_time",
    {
      description: "Return the current time, optionally in a specific IANA timezone",
      inputSchema: z.object({
        timezone: z
          .string()
          .optional()
          .describe("IANA timezone identifier (e.g., 'America/New_York', 'Europe/London')"),
      }),
    },
    async ({ timezone }) => {
      const now = new Date();
      let timeString: string;
      if (timezone) {
        try {
          timeString = now.toLocaleString("en-US", { timeZone: timezone, hour12: false });
        } catch {
          timeString = `Invalid timezone: ${timezone}. Current UTC time: ${now.toISOString()}`;
        }
      } else {
        timeString = now.toISOString();
      }
      return { content: [{ type: "text", text: timeString }] };
    }
  );

  return server;
}

const handler = createMcpHandler(createServer);

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;