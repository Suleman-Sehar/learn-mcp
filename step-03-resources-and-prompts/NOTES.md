https://learn-mcp-step-03.suleman-giaic.workers.dev/mcp

# Step 03: Resources and Prompts

## What I built
Step 03 builds on the Step 02 notes server (Cloudflare Workers, KV namespace `NOTES`). It keeps the same four tools (`list_notes`, `get_note`, `create_note`, `delete_note`) and adds:

- **Resources:** each note is readable at `note://{id}`, and there is a resource list.
- **Prompt:** `summarize_notes`, with an optional `topic` argument.

Step 02 and Step 03 are separate Workers that share one KV namespace, so notes created on one server show up on the other.

## Design decisions
- **Resource list capped at 50.** The SDK ignores `nextCursor` for resource template lists, so pagination would not work for clients. A fixed cap of 50 keeps the behaviour predictable.
- **`topic` is optional.** Notes have no tag field, so there is nothing to filter on by tag. `topic` is an optional hint for what the summary should focus on, and the prompt works without it.

## A bug the Inspector hid
`list_notes` returned the note ids and titles in `structuredContent`, but Claude only read the text block. In the MCP Inspector the list looked correct because the Inspector shows `structuredContent`, so the bug did not show up there. I fixed it by putting the ids and titles in the text block as well. After redeploying, I checked in Claude and it listed both notes by title.

The Step 02 server still has the old behaviour. I did not change it, so Step 02 stays as it was when I tagged it.

## What I found in the clients
- **Claude:** the prompt appears as "Summarize Account Notes" under + > Plugins. Typing `/` lists only skills, and I did not find an option to attach a resource.
-**ChatGPT** does not list prompts or resources. When I addressed the app with @learn-mcp-step-03 and typed 'Summarize Account Notes', it called [tools you saw] and summarized both notes.

## Tests
26 tests, run with `npm test` inside `step-03-resources-and-prompts`.

## Screenshots
- `inspector-tools.png`: the four tools in the MCP Inspector
- `inspector-resources.png`: resources in the MCP Inspector
- `inspector-prompt.png`: the `summarize_notes` prompt in the MCP Inspector
- `claude.png`: the prompt in Claude
- `chatgpt.png`: the server in ChatGPT

## Note on AI assistance
I used AI assistance (Claude, Kilo Code) while building this step and drafting these notes. I ran the tests, checked the behaviour in the Inspector, Claude and ChatGPT myself, and reviewed this file against the code and my screenshots.