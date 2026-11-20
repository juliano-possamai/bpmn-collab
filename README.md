# Collaborative BPMN 2.0 Editor — PoC

Academic proof of concept for evaluating a self-hosted collaborative BPMN architecture. Sprint 3 incrementally validates the frontend, backend, synchronization, access control, and persistence with Docker Compose.

## Current structure

- `apps/web`: TypeScript/Vite application with a bpmn-js modeler, a starter process, and BPMN XML import/export.
- `apps/server`: HTTP health API, a self-hosted Hocuspocus WebSocket server, and a modular identity/access slice for JWT login and document authorization.
- The web collaboration layer keeps Yjs session coordination separate from bpmn-js graph mapping; the server integrity rule uses only the graph fields it needs.
- `infra/docker`: development images for each application.
- `docker-compose.yml`: frontend, backend, MongoDB, and a local persistent volume.
- `docs/architecture`: ADRs and scenarios defined in Sprint 2.
- `docs/evidence`: record of commands and experimental results.

## Requirements

- Docker Desktop with the Linux engine and Docker Compose enabled.
- Node.js and npm do not need to be installed on Windows; dependencies and application processes run in containers.

## Run

From the repository root:

```powershell
docker compose up --build --detach
```

- Frontend: <http://localhost:5173>
- Backend health: <http://localhost:3000/health>
- MongoDB: `localhost:27017`

The frontend status uses the Vite proxy to reach the backend. The backend becomes healthy only after it can ping MongoDB. The `mongo-data` volume preserves local database data when containers are restarted.

### Development hot reload

Compose automatically loads `docker-compose.override.yml`. It mounts `apps/web` and `apps/server` into their development containers while keeping Node.js and installed dependencies inside Docker. Changes to frontend files use Vite HMR; changes to backend TypeScript files restart the server through `tsx watch`. Changes to package manifests or the lockfile still require rebuilding the images with `docker compose up --build --detach`.

On Windows/WSL2, if Vite does not detect saved frontend changes, set `VITE_USE_POLLING=true` in the ignored `.env` file and recreate the web container with `docker compose up --detach --force-recreate web`. Polling checks files periodically and can use more CPU. The default is `false`.

See [development hot reload evidence](docs/evidence/development-hot-reload.md) for the configuration check and runtime verification status.

### Demo accounts

The local PoC login accepts two demo accounts: `alice` / `asdf000` and `bob` / `asdf000`. Both can access `request-review`, `demo`, and `shared-demo`; `alice-private` is restricted to Alice and `bob-private` to Bob. Other document names are denied, apart from the `e2e-` namespace reserved for automated tests. Override the demo passwords and `JWT_SECRET` through an ignored `.env` file; `.env.example` shows the variable names. The Compose defaults are for local evaluation only.

To try collaboration, open the editor in two tabs using the same document name, for example <http://localhost:5173/?document=demo>, then sign in as Alice in one and Bob in the other. Rename or move a basic BPMN shape in one tab; the other tab should reflect the change, including the external label position for events. Import a BPMN diagram containing an added shape, or delete a shape, to check graph synchronization. A different allowed `document` query value opens a separate persisted Yjs document. The shared state currently covers basic shapes, external label positions, and sequence flows, with orphan sequence-flow cleanup. JWT document authorization and MongoDB snapshots are enabled.

To verify recovery after restarting the backend, run the write probe, restart only the server, and run the verification probe:

```powershell
docker compose --profile test run --rm -e PERSISTENCE_PROBE_MODE=write e2e npm run e2e --workspace @tcc/web -- --config=playwright.persistence.config.ts
docker compose restart server
docker compose --profile test run --rm -e PERSISTENCE_PROBE_MODE=verify e2e npm run e2e --workspace @tcc/web -- --config=playwright.persistence.config.ts
```

The probe uses the `e2e-persistence-restart` document and updates a task name. Snapshots are debounced, so a sudden process or host failure can lose edits that have not yet reached MongoDB.

Stop the services while keeping the volume:

```powershell
docker compose down
```

## Available checks

```powershell
docker compose exec -T server npm run typecheck --workspace @tcc/server
docker compose exec -T web npm run typecheck --workspace @tcc/web
docker compose --profile test run --rm e2e npm run test --workspace @tcc/server
docker compose --profile test run --build --rm e2e
docker compose ps
```

The Playwright test container is started only with the `test` profile. Stage results are recorded in [`docs/evidence`](docs/evidence/).

## Pinned dependencies in this foundation

Direct npm dependencies are pinned in `package.json` and `package-lock.json`; container images use specific tags. Installed dependencies include TypeScript, tsx, Fastify, `@fastify/jwt`, the official MongoDB driver, Vite, bpmn-js, Playwright Test, Yjs, and Hocuspocus.

## Next stages

1. Consolidate the experimental results and limitations from `docs/evidence/`; repeat concurrency and latency runs if stronger evidence is needed for the academic evaluation.

The current editor and collaboration stages include browser checks for basic BPMN editing, XML exchange, two-client synchronization, concurrent shape movement, a deletion-versus-connection race, server-side JWT document authorization, BSON Binary snapshots, backend restart recovery, and a local 30-sample edit-to-render latency observation. The selected BPMN scenarios include orphan sequence-flow cleanup and XML round-trip checks. Snapshot history and production security are not implemented or evaluated. See the [Sprint 3 experimental summary](docs/evidence/sprint-3-summary.md) and [`docs/evidence`](docs/evidence/) for scenario coverage, measured results, and limitations.
