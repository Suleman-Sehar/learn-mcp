import { describe, it, expect, beforeAll, beforeEach, afterEach } from "vitest";
import { env as workerEnv } from "cloudflare:workers";
import worker from "../src/index";
import { setupAuthDb, makeUser } from "./auth-helpers";

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

beforeAll(async () => {
  await setupAuthDb();
});

async function rawMcp(token: string | null, method: string, params: Record<string, unknown> = {}): Promise<Response> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    Host: "example.com",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return worker.fetch(
    new Request("http://example.com/mcp", {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
    workerEnv,
    ctx
  );
}

async function rpc(token: string, method: string, params: Record<string, unknown> = {}): Promise<any> {
  const response = await rawMcp(token, method, params);
  const raw = await response.text();
  const jsonText = response.headers.get("content-type")?.includes("text/event-stream")
    ? raw.split("\n").find((l) => l.startsWith("data:"))?.slice(5).trim() ?? ""
    : raw;
  if (!jsonText) throw new Error(`Empty body, status ${response.status}`);
  const data = JSON.parse(jsonText) as { result?: any; error?: { message?: string } };
  if (data.error) throw new Error(data.error.message ?? "MCP error");
  return data.result;
}

const callTool = (token: string, name: string, args: Record<string, unknown> = {}) =>
  rpc(token, "tools/call", { name, arguments: args });

async function purgeNotes() {
  const kv = workerEnv.NOTES;
  const list = await kv.list({ prefix: "org:", limit: 1000 });
  await Promise.all(list.keys.map((k) => kv.delete(k.name)));
}

describe("auth and tenant isolation", () => {
  beforeEach(purgeNotes);
  afterEach(purgeNotes);

  it("rejects a request with no token: 401 with discovery info", async () => {
    const res = await rawMcp(null, "tools/list");
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("resource_metadata");
  });

  it("rejects an invalid token with 401", async () => {
    const res = await rawMcp("not-a-real-token", "tools/list");
    expect(res.status).toBe(401);
  });

  it("refuses a signed-in user who belongs to no company (403)", async () => {
    const lonely = await makeUser({ label: "lonely", noCompany: true });
    const res = await rawMcp(lonely.token, "tools/list");
    expect(res.status).toBe(403);
  });

  it("one user cannot see, read or delete another user's note", async () => {
    const alice = await makeUser({ label: "alice" });
    const bob = await makeUser({ label: "bob" });

    const created = await callTool(alice.token, "create_note", { title: "Alice secret", body: "private" });
    const aliceNoteId = (created.structuredContent as { id: string }).id;

    const bobList = await callTool(bob.token, "list_notes");
    expect(bobList.structuredContent.notes).toEqual([]);

    const bobGet = await callTool(bob.token, "get_note", { id: aliceNoteId });
    expect(bobGet.isError).toBe(true);

    const bobDelete = await callTool(bob.token, "delete_note", { id: aliceNoteId });
    expect(bobDelete.isError).toBe(true);

    await expect(rpc(bob.token, "resources/read", { uri: `note://${aliceNoteId}` })).rejects.toThrow();
    const bobResources = await rpc(bob.token, "resources/list");
    expect(bobResources.resources).toEqual([]);

    const stillThere = await callTool(alice.token, "get_note", { id: aliceNoteId });
    expect(stillThere.isError).toBeUndefined();
  });

  it("two users in the same company still only see their own notes", async () => {
    const admin = await makeUser({ label: "boss" });
    const member = await makeUser({ label: "worker", role: "member", orgId: admin.orgId });

    await callTool(admin.token, "create_note", { title: "Boss note", body: "x" });
    const memberList = await callTool(member.token, "list_notes");
    expect(memberList.structuredContent.notes).toEqual([]);
  });

  it("list_company_members: a member gets a 403-style error, an admin sees only their own company", async () => {
    const admin = await makeUser({ label: "boss2" });
    const member = await makeUser({ label: "worker2", role: "member", orgId: admin.orgId });
    const outsider = await makeUser({ label: "outsider" });

    const denied = await callTool(member.token, "list_company_members");
    expect(denied.isError).toBe(true);
    expect(denied.content[0].text).toContain("403");

    const allowed = await callTool(admin.token, "list_company_members");
    expect(allowed.isError).toBeUndefined();
    const ids = (allowed.structuredContent.members as { userId: string }[]).map((m) => m.userId).sort();
    expect(ids).toEqual([admin.userId, member.userId].sort());
    expect(ids).not.toContain(outsider.userId);
  });
});