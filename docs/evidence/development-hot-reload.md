# Evidence — Development Hot Reload

## Configuration

- `docker-compose.override.yml` bind-mounts `apps/web` and `apps/server` into their respective development containers. Dependencies remain installed in the images.
- Vite provides frontend HMR. Set `VITE_USE_POLLING=true` in the ignored `.env` file only if file notifications from the Windows/WSL2 host are not detected; polling is disabled by default.
- The backend's existing `tsx watch` command restarts the server when watched TypeScript files change.

## Checks and results

| Command/check | Result |
| --- | --- |
| `docker compose config --format json` | Passed: Compose resolved source bind mounts for both apps and `VITE_USE_POLLING=false` by default. |
| `docker compose up --build --detach web server` | Not completed: Docker Desktop's Linux engine was unavailable at the named pipe when invoked. The running containers could not be recreated with the new mounts. |
| Browser HMR / backend watch behavior | Not runtime-verified in this environment. |

No application tests were run for this configuration-only change.
