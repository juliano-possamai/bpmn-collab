# Collaborative BPMN 2.0 Editor — PoC

Academic proof of concept for evaluating a self-hosted collaborative BPMN architecture. Sprint 3 is being implemented incrementally; this stage sets up the frontend, backend, and MongoDB with Docker Compose.

## Current structure

- `apps/web`: TypeScript/Vite application with a bpmn-js modeler, a starter process, and BPMN XML import/export.
- `apps/server`: HTTP health API and a self-hosted Hocuspocus WebSocket server for Yjs collaboration.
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

To try collaboration, open the editor in two tabs using the same document name, for example <http://localhost:5173/?document=demo>. Rename the **Review request** task in one tab; the other tab should show the same name. A different `document` query value opens an isolated in-memory document. At this stage, only BPMN element names are synchronized, and the WebSocket endpoint has no JWT authorization or persistent storage.

Stop the services while keeping the volume:

```powershell
docker compose down
```

## Available checks

```powershell
docker compose exec -T server npm run typecheck --workspace @tcc/server
docker compose exec -T web npm run typecheck --workspace @tcc/web
docker compose --profile test run --build --rm e2e
docker compose ps
```

The Playwright test container is started only with the `test` profile. Stage results are recorded in [`docs/evidence`](docs/evidence/).

## Pinned dependencies in this foundation

Direct npm dependencies are pinned in `package.json` and `package-lock.json`; container images use specific tags. Installed dependencies include TypeScript, tsx, Fastify, the official MongoDB driver, Vite, bpmn-js, Playwright Test, Yjs, and Hocuspocus. JWT dependencies will be added in the access-control stage.

## Next stages

1. Expand synchronized BPMN operations and implement activity deletion precedence and orphan-connection removal; validate integrity and XML round-tripping.
2. Add individual JWT authentication and server-side document authorization.
3. Persist Yjs snapshots as BSON Binary in MongoDB and test recovery after a restart.
4. Execute and document scenarios P01–P07 from `docs/architecture/poc-cenarios.md`.

The current editor and collaboration stages validate basic BPMN editing, XML exchange, and task-name synchronization for P01. They do not yet validate concurrent topology changes, the BPMN deletion policy, authentication/authorization, BPMN document persistence, or production security.
