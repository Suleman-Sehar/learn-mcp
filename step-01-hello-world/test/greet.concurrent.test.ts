import { describe, it, expect } from "vitest";
import worker from "../src/index";

const ctx = { waitUntil() {}, passThroughOnException() {} } as any;

async function callGreet(name: string): Promise<string> {
  const request = new Request("http://example.com/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Host: "example.com",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "greet", arguments: { name } },
    }),
  });

  const response = await worker.fetch(request, {} as any, ctx);
  const raw = await response.text();
  // The server may reply with plain JSON or an event stream ("data: {...}").
  const jsonText =
    response.headers.get("content-type")?.includes("text/event-stream")
      ? raw.split("\n").find((l) => l.startsWith("data:"))?.slice(5).trim() ?? ""
      : raw;
  if (!jsonText) throw new Error(`Empty body, status ${response.status}`);
  const data = JSON.parse(jsonText) as {
    result?: { content?: { text?: string }[] };
    error?: { message?: string };
  };
  if (data.error) throw new Error(`${response.status}: ${data.error.message}`);
  return data.result?.content?.[0]?.text ?? "";
}

describe("greet tool - concurrent requests", () => {
  it("returns each name in its own response when called concurrently", async () => {
    const names = Array.from({ length: 20 }, (_, i) => `User${i}`);
    const results = await Promise.all(names.map((n) => callGreet(n)));
    results.forEach((text, i) => {
      expect(text).toBe(`Hello, ${names[i]}!`);
    });
  });
});