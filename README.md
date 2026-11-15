# Collaborative BPMN 2.0 Editor — PoC

Academic proof of concept for evaluating a self-hosted collaborative BPMN architecture. Sprint 3 is being implemented incrementally; this stage sets up the frontend, backend, and MongoDB with Docker Compose.

## Current structure

- `apps/web`: TypeScript/Vite application. `bpmn-js` is installed; this stage shows a placeholder page and does not instantiate the modeler yet.
- `apps/server`: minimal HTTP API with a health endpoint that checks its MongoDB connection.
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

Stop the services while keeping the volume:

```powershell
docker compose down
```

## Available checks

```powershell
docker compose exec -T server npm run typecheck --workspace @tcc/server
docker compose exec -T web npm run typecheck --workspace @tcc/web
docker compose ps
```

Executed commands and observed limitations are recorded in [`docs/evidence/sprint-3-stage-1.md`](docs/evidence/sprint-3-stage-1.md).

## Pinned dependencies in this foundation

Direct npm dependencies are pinned in `package.json` and `package-lock.json`; container images use specific tags. Installed dependencies include TypeScript, tsx, Fastify, the official MongoDB driver, Vite, and bpmn-js. Yjs, Hocuspocus, and JWT dependencies will be added in the stages that implement collaboration and access control.

## Next stages

1. Instantiate bpmn-js and validate BPMN XML import/export.
2. Synchronize a structured model with Yjs between two clients.
3. Implement activity deletion precedence and orphan-connection removal; validate integrity and XML round-tripping.
4. Add individual JWT authentication and server-side document authorization.
5. Persist Yjs snapshots as BSON Binary in MongoDB and test recovery after a restart.
6. Execute and document scenarios P01–P07 from `docs/architecture/poc-cenarios.md`.

This foundation does not yet validate collaboration, authentication/authorization, BPMN document persistence, or production security.
