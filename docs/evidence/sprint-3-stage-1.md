# Evidence — Sprint 3, Stage 1

## Objective

Prepare the TypeScript monorepo and local development environment with the frontend, backend, and MongoDB in Docker Compose.

## Pinned versions

- Node.js: `24.11.1-alpine3.22`
- MongoDB: `8.0.17`
- TypeScript: `5.9.3`
- tsx: `4.23.15`
- Fastify: `5.12.8`
- MongoDB Node.js Driver: `7.9.0`
- Vite: `8.3.8`
- bpmn-js: `18.31.1`
- `@types/node`: `24.19.2`

Direct npm dependencies are pinned in `package-lock.json`. The Node image was pulled with digest `sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43` during this run.

## Commands run and results

| Command/check | Result |
| --- | --- |
| `docker run ... npm install --package-lock-only --ignore-scripts` | Generated the lockfile; after updating Fastify to `5.12.8`, npm reported `0 vulnerabilities`. |
| `docker compose up --build --detach` | Built the images and started the services. |
| `docker compose ps` | `mongo`, `server`, and `web` reached `healthy`. |
| Internal `web → /api/health` check | HTTP `200`, response `{"status":"ok","database":"ok"}`. |
| `Invoke-RestMethod -Uri http://localhost:3000/health` on Windows host | Returned `status=ok`, `database=ok`. |
| `Invoke-RestMethod -Uri http://localhost:5173` on Windows host | Returned HTML containing the initial page title. |
| `docker compose exec -T server npm run typecheck --workspace @tcc/server` | Passed. |
| `docker compose exec -T web npm run typecheck --workspace @tcc/web` | Passed after fixing the use of `await` in the entry script. |
| `docker compose exec -T server npm audit` | `0 vulnerabilities` after updating Fastify and regenerating the lockfile. |

## Evidence limits

- The web page is a placeholder; bpmn-js is installed, but the modeler has not been instantiated.
- The health API validates MongoDB connectivity; BPMN documents and Yjs snapshots are not persisted yet.
- Yjs, collaborative WebSocket sessions, JWT, document authorization, conflict handling, BPMN XML round-tripping, and snapshot recovery have not been implemented or validated.
- Experimental scenarios P01–P07 remain for later stages.
