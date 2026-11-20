# Evidence — Sprint 3, Stage 7

## Objective

Repeat P02 and P03 browser scenarios across isolated documents. Cover palette-based shape creation, simultaneous movement of different shapes, independent edits to one shape, live sequence-flow creation against task deletion, structured state comparison between clients, and BPMN XML round-trip.

## Method

- Each repeated attempt used a new document ID and two independent browser contexts signed in as Alice and Bob.
- P02 simultaneous movement: both users moved different shapes at the same time. Each exported XML file was parsed into node IDs/types/names/bounds and connection IDs/endpoints/names/waypoints; client structures were compared and both requested moves had to change the initial bounds.
- P02 same element: Bob's rename was buffered offline while Alice moved the same task. The divergent states were checked before resuming traffic, then the converged exported structures and which edit survived were recorded.
- P02 palette: attempted task creation from the visible bpmn-js palette while the other client moved a shape. The expected shape count and remote appearance were checked in each isolated document.
- P03: Bob created a second sequence flow from the start event to the review task while Alice deleted that task. The test checked the pre-convergence conflict, final client state, orphan references, and an export/import/export XML round-trip.

## Commands and results

| Command/check | Result |
| --- | --- |
| `docker compose --profile test run --build --rm e2e npm run e2e --workspace @tcc/web -- --grep "P02|P03" --workers=1` | Exit 0; six scenarios reported. Existing one-shot P02/P03 passed. Repeated P02 simultaneous movement passed 10/10; same-element experiment converged 10/10; repeated P03 passed 10/10 including XML round-trip. Palette diagnosis recorded 0/10 creation attempts; it is marked as an expected failure so the other scenarios continue. |
| `docker compose --profile test run --rm e2e npm run typecheck --workspace @tcc/web` | Passed. |

### P02 results

- Different-shape simultaneous movements: all 10 independent documents converged to matching structured states. Both requested moves took effect in every attempt. The exported start-event bounds were `[162,192,36,36]` and review-task bounds `[295,150,110,80]`, changed from the starter model's `[180,180,36,36]` and `[280,158,110,80]`.
- Concurrent edits on one task: structured states converged in 10/10 attempts, but both independent changes did not survive together. Rename survived in 5/10 attempts; movement survived in the other 5/10. Each run retained one and lost the other.
- Palette creation: 0/10 attempts created the task through the Playwright palette interaction. The editor showed no new shape after the action. This is an automation observation; manual browser confirmation is needed before concluding that the product's palette interaction itself is broken.

### P03 results

- The live duplicate connection was present in Bob's divergent state in all 10 attempts; Alice's competing state had already removed the review task.
- After synchronization, both clients converged in all 10 attempts. No flow referenced a missing node.
- After export, import into the second client, and re-export, both structured states still matched and remained free of orphan references in all 10 attempts.
- Observed round-trip state retained a connection with ID `Flow_Start_Review` from `StartEvent_RequestReceived` to `EndEvent_Reviewed` after the review task was deleted. It is structurally connected and is not an orphan; this rewiring/retention behavior should be examined against the intended conflict policy before making a broader integrity claim.

## Limits

- These results cover the fixed starter model, two local browser clients, the tested gesture pattern, and ten repetitions per scenario. They do not establish behavior for larger diagrams or all BPMN element types.
- Playwright could not create a palette task in these attempts, so palette-based editing and its synchronization were not validated.
- The same-element race demonstrates convergence but also a lost independent update. The current element-level collaboration representation does not preserve both fields in this race.
- P03 confirms no orphan references and a successful tested XML round-trip. It does not establish full BPMN 2.0 conformance or prove that the observed Start-to-End connection is the only acceptable outcome.
