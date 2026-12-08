import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export const badDoNoteTool = (server: McpServer) => {
  server.registerTool(
    "do_note",
    {
      inputSchema: {
        data: z.string(),
      },
    },
    async ({ data }) => {
      if (!data) {
        throw new Error("Missing data");
      }
      return { content: [{ type: "text", text: `Note operation: ${data}` }] };
    }
  );
};