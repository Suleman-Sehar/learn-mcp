# Step 02: Bad design vs good design

The bad tool is in `src/bad-tools-example.ts`. It is exported but never registered, so it is not part of the running server.

| Aspect | Bad: `do_note` | Good: my four notes tools |
|---|---|---|
| Name | `do_note` does not say whether it reads, creates or deletes, so the model has to guess. | `list_notes`, `get_note`, `create_note`, `delete_note` each say what they do. |
| Description | None. The model chooses tools from their descriptions, so it has nothing to go on. | Each starts with when to use it, for example "Use this only when the user explicitly asks to delete..." |
| Input schema | One `data: z.string()` accepts anything, including empty or malformed input. | Ids must be UUIDs, titles are 1-120 characters, bodies 1-5000. In the Inspector a bad id was rejected with "Invalid UUID" before touching KV. |
| Annotations | None, so a host cannot tell a read from a delete. | Read tools are `readOnlyHint`, `delete_note` is `destructiveHint`, and `openWorldHint` is false everywhere. |
| Output | A plain text string. | `structuredContent` with a registered `outputSchema`, plus a short text summary. |
| Errors | Throws an exception, which gives the model nothing to act on. | Returns `isError: true` with a next step, e.g. "No note with id X. Call list_notes to see valid ids." |

## What testing in Claude and ChatGPT taught me

- With my first descriptions, "What notes do I have?" made Claude mix in notes from its own context, because "notes" is generic. I added "Stockroom account notes" and "not the user's other notes or memory" to `list_notes`.
- There is no update tool, and both models faked an edit by creating a second note. I added "there is no update tool: do not create a duplicate" to `create_note`.
- When two Sara notes existed, ChatGPT asked which one to delete, which is what the `delete_note` description asks for. I added "ask which one" so Claude does the same.
- After the changes I redeployed, refreshed both clients and repeated the five prompts, and all five behaved as I expected. The screenshots in this folder are from the first run, before the description changes.
- Descriptions influence the model but do not guarantee behavior.

## Why granularity is this way

Four small tools let each description say exactly when to use it, let annotations mark only delete as destructive, and keep input schemas tight (UUID id, bounded strings). A single `manage_notes` tool with a mode field would need a looser schema to cover all cases, the host could not mark just the delete operation as destructive, and the model would have to guess the right mode from a combined description.