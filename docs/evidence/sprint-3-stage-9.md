# Evidence — Sprint 3, Palette Interaction and Accepted Conflict Outcomes

## Objective

Validate palette-based BPMN task creation with Playwright, confirm remote visibility and structured XML agreement, and record the accepted PoC outcomes for same-property conflicts and P03 flow reconnection.

## Method

- Two independent browser contexts authenticated as Alice and Bob in a new document for each repetition.
- Alice activated task creation from the bpmn-js palette, positioned the task over an open area of the canvas, and confirmed placement. Bob's rendered diagram and the exported structured BPMN XML from both clients were checked.
- Palette creation was tested as its own operation. Concurrent movement remains covered by a separate P02 scenario.
- The P03 regression now explicitly checks the accepted Start-to-End connection after the XML round-trip, in addition to state convergence and absence of orphan endpoints.

## Commands and results

| Command/check | Result |
| --- | --- |
| `docker compose --progress quiet --profile test run --build --rm e2e npm run e2e --workspace @tcc/web -- --grep "P02 repeats palette creation" --workers=1` | Passed: task creation, remote visibility, and structured-state comparison in 10/10 isolated documents. Each exported model contained 4 nodes and 2 flows. |
| `docker compose --progress quiet --profile test run --build --rm e2e npm run e2e --workspace @tcc/web -- --workers=1` | Passed: all 17 Playwright tests. The suite also repeated different-element movement, same-element edits, and P03 ten times each. |
| `docker compose --progress quiet --profile test run --rm e2e npm run typecheck --workspace @tcc/web` | Passed. |

The full run measured 30 local edit-to-remote-render samples: median **8.55 ms**, P95 **9.8 ms**. This is an exploratory measurement from one local Docker Compose run.

## Outcomes

- **Palette creation and synchronization:** task creation succeeded in 10/10 documents. In every attempt, Bob saw Alice's task, and the parsed structured state exported by both clients was equal.
- **P02 same-element independent properties:** rename and movement both survived in 10/10 attempts. The sequential rename-then-move scenario also passed 10/10.
- **Same-property conflict policy:** replicas converge to one deterministic winning value. This behavior is accepted as sufficient for this PoC's scope; it does not merge the meaning of two competing names or geometries.
- **P03:** after deleting the intermediate task, the flow from `StartEvent_RequestReceived` to `EndEvent_Reviewed` remained present after XML round-trip in 10/10 attempts. All replicas converged and no flow referenced a missing node. This reconnection is accepted for the PoC's tested case.

## Limits

The evidence covers the fixed starter model, two local browser clients, the gestures and conflict cases described here, and ten repetitions per repeated scenario. Palette creation was verified independently from another client's simultaneous movement. The accepted P03 result does not establish semantic correctness for other deletion patterns or BPMN element types. The latency sample is not a controlled benchmark.
