# Evidence — Sprint 3, Stage 3

## Objective

Validate initial Yjs synchronization between two browser clients for P01 while keeping the collaborative state separate from BPMN XML.

## Implementation

- Add a self-hosted Hocuspocus WebSocket server to the existing backend process on port `1234`.
- Connect the frontend through the Vite WebSocket proxy and select a document with the `document` query parameter.
- Store BPMN element names in a Yjs `Y.Map`, keyed by BPMN element ID. The XML remains in bpmn-js and is not copied into the CRDT state.
- Apply remote name changes through bpmn-js modeling commands and publish local command-stack changes back to Yjs.
- Pin Yjs to `13.6.33` and Hocuspocus server/provider to `4.8.0`.

## Commands run and results

| Command/check | Result |
| --- | --- |
| `docker compose --profile test run --build --rm e2e` | Passed: 5 Playwright tests, including a two-client name synchronization test and isolation between distinct document names. |
| `docker compose exec -T server npm run typecheck --workspace @tcc/server` | Passed. |
| `docker compose exec -T web npm run typecheck --workspace @tcc/web` | Passed. |
| `docker compose exec -T server npm audit` | Reported `0 vulnerabilities`. |
| `docker compose ps` | `mongo`, `server`, and `web` healthy. |

## Evidence limits

- P01 coverage is limited to changing a named BPMN element's label. Element creation, movement, deletion, geometry, and concurrent conflicting edits are not synchronized by this stage.
- The shared Yjs document is held in Hocuspocus memory. Restart recovery and MongoDB BSON snapshots remain unimplemented.
- Document names select separate rooms but are not authorization boundaries. JWT authentication and server-side document permissions remain unimplemented; this stage is for local PoC evaluation only.
- The WebSocket endpoint is reachable through the Vite development proxy. Production proxying, TLS, and deployment security are not evaluated.
