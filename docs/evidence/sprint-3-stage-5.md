# Evidence — Sprint 3, Stage 5

## Objective

Persist consolidated Yjs document snapshots as BSON Binary in self-hosted MongoDB and recover them when a collaboration document is loaded after a backend restart.

## Implementation

- Add an application port for loading and storing opaque Yjs snapshot bytes; the MongoDB adapter stores one BSON Binary snapshot per document name.
- Load the saved update from MongoDB before Hocuspocus synchronizes a newly opened document, after WebSocket authentication has succeeded.
- Store full Yjs state updates through Hocuspocus `onStoreDocument`, using a 1 second debounce and a 5 second maximum debounce.
- Await Hocuspocus shutdown and document unloading before closing the MongoDB client, so pending stores can complete on normal shutdown.
- Add a backend MongoDB test that verifies the BSON Binary type and restores the encoded update into a fresh Yjs document.
- Add a Playwright recovery probe that changes a task name, restarts the server container, then verifies the name from the same document.

## Commands run and results

| Command/check | Result |
| --- | --- |
| `docker compose --profile test run --rm e2e sh -lc "npm run typecheck --workspace @tcc/web && npm run typecheck --workspace @tcc/server && npm run test --workspace @tcc/server"` | Passed: both typechecks and all 6 backend tests, including BSON Binary storage and Yjs restoration. |
| `docker compose --profile test run --rm -e PERSISTENCE_PROBE_MODE=write e2e npm run e2e --workspace @tcc/web -- --config=playwright.persistence.config.ts` | Passed: task name written through the UI and snapshot stored. |
| `docker compose restart server` | Passed: backend container restarted while MongoDB and its volume remained running. |
| `docker compose --profile test run --rm -e PERSISTENCE_PROBE_MODE=verify e2e npm run e2e --workspace @tcc/web -- --config=playwright.persistence.config.ts` | Passed: the UI recovered the changed task name from the same Yjs document. |
| `docker compose --profile test run --rm e2e` | Passed: all 9 existing Playwright tests. |
| `docker compose ps` | Passed: MongoDB, backend, and frontend reported healthy. |

## Evidence limits

- Snapshots are debounced after changes (1 second, with a maximum interval of 5 seconds during continuous changes). A process or host failure can lose changes that have not yet been stored.
- A normal backend shutdown flushes pending Hocuspocus stores before MongoDB closes. Abrupt shutdown and MongoDB write failures are not retried by a durable queue.
- Only the latest snapshot per document is retained. Snapshot history, rollback, retention policies, and migrations are outside this PoC stage.
- MongoDB stores the Yjs binary update, not BPMN XML. BPMN structural validation remains handled by the existing collaboration graph-integrity logic.
