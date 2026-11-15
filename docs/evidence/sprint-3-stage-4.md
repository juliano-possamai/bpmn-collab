# Evidence — Sprint 3, Stage 4

## Objective

Validate individual JWT authentication and server-side document authorization for the P07 PoC scenario.

## Implementation

- Add `POST /auth/login` with two local demo identities: Alice and Bob.
- Issue HS256 JWTs with a 15-minute lifetime, required subject/username claims, configured issuer, and audience.
- Verify token signature, algorithm, issuer, audience, and expiration in Hocuspocus `onAuthenticate` before a client receives or updates document state.
- Enforce an explicit document allowlist for each demo identity, plus an `e2e-` namespace for isolated automated-test rooms; log denied WebSocket authentication without logging tokens or passwords.
- Add a minimal frontend sign-in screen and pass the access token to the collaboration provider.
- Keep demo identities and their passwords in memory/environment configuration; persistent identity storage and token refresh are outside the PoC stage.

## Commands run and results

| Command/check | Result |
| --- | --- |
| `docker compose --profile test run --rm e2e npm run typecheck --workspace @tcc/server` | Passed. |
| `docker compose --profile test run --rm e2e npm run typecheck --workspace @tcc/web` | Passed. |
| `docker compose --profile test run --rm e2e npm run test --workspace @tcc/server` | Passed: 5 tests, including allowed/denied document access, invalid credentials/token, expired JWT, and graph integrity. |
| `docker compose --profile test run --build --rm e2e` | Passed: 8 Playwright tests, including login failure, private-document denial before state sharing, and collaboration between Alice and Bob. |
| `docker run --rm --mount type=bind,source=C:\projects\bpmn_collab,target=/workspace -w /workspace node:24.11.1-alpine3.22 npm audit --workspace @tcc/server` | Passed after pinning `@fastify/jwt` to `10.2.8`: 0 vulnerabilities. |

## Evidence limits

- The two users are local PoC fixtures, not accounts from a persistent identity provider. Passwords are provided through environment variables and compared in memory; no password database, password reset, refresh-token flow, or revocation list is implemented.
- Document permissions are a small explicit allowlist for the PoC. There are no roles, group management, invitation flow, or administrative UI. The demo users share the test-only `e2e-` namespace.
- JWT is signed with a symmetric HS256 secret shared by the HTTP and WebSocket server in this single-process deployment. Production key rotation, TLS, CSRF strategy, rate limiting, and deployment security are not evaluated.
- Token expiration is checked when a WebSocket session authenticates. An already established connection is not proactively closed when its token expires; this behavior is not evaluated in P07.
- MongoDB snapshot persistence is outside this authentication stage and is tracked separately from the identity/access implementation.
