# Multiplayer / cloud-save and Watch QA — Dec. 26, 2026

**Scope:** Disposable two-client simulation of the exact deployed store and Watch source, with localStorage, EventSource and HTTP transport mocks restricted to `example.invalid`. Separately, actual Chromium rendered a sanitizer fixture served from localhost under a strict CSP. No production Firebase requests, real campaign writes, player PIN reads, or real multiplayer sessions were performed.

## Reproduced bugs
- Rapid same-device PATCHes could commit in reversed order: HP 10 → 9 → 8 ended as 9 in the shared state when the older request arrived last.
- Simultaneous chat/log appends could replace the entire older collection and lose the other player's entry.
- Older broadcast cleanup used the *currently open* table, so switching could erase the new table's presence. A late image frame could overwrite the game-end marker; old watcher heartbeats and EventSource callbacks could follow the prior table.
- Malformed Watch SSE raised an uncaught exception; spectator markup was inserted as raw HTML with active attributes and external image URLs.
- A failed save could be hidden by a successful "updated" timestamp request.

## Repairs
- Serialize accepted writes per table and retry in order. Patches remain field-level; different tables drain separately. Overlay queued optimistic fields over reconnect/remote echoes so old frames cannot temporarily roll back a new accepted edit. Keep refused data paths visibly unsaved until the corresponding path is successfully saved. Append log/chat by unique entry ID.
- Capture broadcast table and run identity, close old streams/heartbeats before the table switch, serialize frame/end requests, reject stale stream run IDs and malformed data.
- Watch rendering uses inert, noninteractive markup with an element/attribute allowlist, local asset or raster image checks, safe CSS values, scoped SVG IDs, and scrubbed password/hidden inputs. This is viewer-side defense-in-depth, not backend authorization.

## Verified
- 7/7 two-client store scenarios, including ordered edits, independent fields, delayed failure and reconnect, overlapping ancestor/child writes, concurrent append, old-table retries, persistent rejected-save warning.
- 13/13 existing store regression checks; prior merge-dependent wire assertion now checks ordered PUT then PATCH without changing the actual behavior expected.
- 5/5 sender/watcher transport simulations (no viewers means no streaming; end/new game ordering, table isolation, heartbeat cleanup, malformed SSE/img URL rejection).
- 7/7 actual Chromium DOM sanitizer checks: remove active content, event/navigation/host IDs, retain raster/local sprites, reject external CSS and fixed overlays, preserve safe SVG gradients, scrub sensitive controls, reject over-size/malformed frame.
- No actual live database write, real multi-device Firebase test, server-side auth enforcement, or persistent-offline-outbox/reload guarantee. Simultaneous changes by different players to the *same field* remain last server write; cross-device compare-and-swap requires a separately designed protocol.

Repeat locally: `node --experimental-vm-modules tests/multiplayer-store.cjs`; `node --experimental-vm-modules tests/watch-multiplayer.cjs`; `node tests/store-regression.mjs`. Copy `tests/watch-sanitizer.html.txt` to a temporary localhost-only HTML fixture to execute DOM checks. Never point these tests at the real campaign.
