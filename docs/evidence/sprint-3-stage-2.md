# Evidence — Sprint 3, Stage 2

## Objective

Provide a basic editable BPMN 2.0 modeler with BPMN XML import/export and browser-based round-trip checks.

## Implementation

- Instantiate bpmn-js Modeler and load a small request-review process from `apps/web/public/starter.bpmn`.
- Give the editor a definite viewport height, then center and scale the imported diagram to use 80% of the available canvas while preserving padding.
- Support editing task labels, importing `.bpmn`/`.xml` files, and exporting the current model as `diagram.bpmn`.
- Add a Playwright E2E profile to Docker Compose. Playwright and its browser image are pinned to `1.65.1`.
- Preserve the previous stage's HTTP/MongoDB health indicator.

## Commands run and results

| Command/check | Result |
| --- | --- |
| `docker compose --profile test run --build --rm e2e` | Passed: 4 Playwright tests. They cover the diagram using the canvas viewport, rendering/edit/export/reimport, a user import not being overwritten by a delayed starter load, and the modeler remaining active after a simulated back-forward cache restore. |
| `docker compose exec -T server npm run typecheck --workspace @tcc/server` | Passed. |
| `docker compose exec -T web npm run typecheck --workspace @tcc/web` | Passed, including frontend source, Playwright tests, and Playwright config. |
| `docker compose ps` | `mongo`, `server`, and `web` remained `healthy`. |
| `docker compose exec -T server npm audit` | Reported `0 vulnerabilities`. |

An earlier E2E run returned HTTP `403` because Vite rejected the Compose hostname. The Vite server now permits only the internal `web` hostname; the final E2E run passed. A separate review identified the two lifecycle races covered by the regression tests; both were fixed. One intermediate regression run timed out because the test waited for the starter request after navigation; the observer was moved before navigation. A subsequent run used the previously built E2E image; rebuilding with `--build` included the corrected test, and all four tests passed.

The interface report exposed a layout issue: the inner diagram viewport initially measured 156 px tall while the editor canvas measured 583 px, leaving the starter diagram at its natural scale. The application shell now has a definite viewport height, and the import flow centers and scales the diagram using its actual bounds. The test now checks that the diagram uses more than half the canvas width and that the diagram viewport fills at least 80% of the canvas height. The final run passed all four tests.

## Evidence limits

- XML round-trip assertions cover this sample process, its task ID, and its two sequence-flow IDs; this does not establish general BPMN 2.0 conformance.
- Importing malformed XML, large models, collaboration, conflict handling, access control, and document persistence are not covered by this stage.
- The Playwright scenario runs in Chromium only. It does not validate other browsers or mobile layouts.
- The back-forward cache check dispatches browser lifecycle events in Chromium; it does not measure BFCache behavior across browser engines.
