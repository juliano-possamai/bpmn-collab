# Evidence — Collaboration boundary refactoring

## Objective

Make the collaboration code easier to reason about and test by separating bpmn-js mapping, Yjs session orchestration, and the Hocuspocus provider factory. Keep the backend graph-integrity rule dependent only on graph identity and endpoints.

## Changes

- `BpmnModelerAdapter` owns bpmn-js event subscriptions, state capture, remote graph application, and external-label positioning.
- `BpmnCollaboration` owns Yjs state, provider callbacks, synchronization guards, and session lifecycle.
- `HocuspocusProviderFactory` owns the WebSocket URL, JWT token wiring, and Hocuspocus-specific callback translation; it is injected into the collaboration session.
- The server graph-integrity function now accepts only shape IDs and connection endpoints, rather than duplicating the frontend's geometry and label state.

## Verification

| Command/check | Result |
| --- | --- |
| `docker compose --profile test run --build --rm e2e sh -lc "npm run typecheck --workspace @tcc/web && npm run typecheck --workspace @tcc/server && npm run test --workspace @tcc/server && npm run e2e --workspace @tcc/web"` | Passed: both typechecks, all 6 backend tests, and all 9 Playwright tests. |
| `docker compose --profile test run --rm -e PERSISTENCE_PROBE_MODE=write e2e npm run e2e --workspace @tcc/web -- --config=playwright.persistence.config.ts` | Passed: the collaboration UI updated a document through the injected Hocuspocus provider. |
| `docker compose restart server` | Passed. |
| `docker compose --profile test run --rm -e PERSISTENCE_PROBE_MODE=verify e2e npm run e2e --workspace @tcc/web -- --config=playwright.persistence.config.ts` | Passed: the document was restored after the restart. |

## Limits

- The Playwright suite verifies the real Hocuspocus provider and browser behavior. The provider factory seam is available for unit tests, but no second provider implementation is part of this PoC.
- The bpmn-js adapter remains integration-tested through the browser; a detailed fake modeler test double is not maintained.
