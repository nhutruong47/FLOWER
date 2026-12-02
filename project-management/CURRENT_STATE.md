# Current state

- **Last updated:** 2026-12-02
- **Read this first** at the start of every session, then follow the `project-orchestration` skill.

## Where we are

| Item | State |
|---|---|
| Phase | **Live COD implemented; production readiness not yet verified.** `TASK-018` and `TASK-019` are in `TESTING`. |
| Backend (`backend/`) | 12 Spring Boot modules and 10 Flyway migrations. `mvnw.cmd -o verify -B` built successfully with 12 unit/Modulith tests passing; all 6 PostgreSQL integration tests were skipped locally because Docker was unavailable. |
| Frontend (`frontend/`) | `/checkout` and `/order-delivery` use the live COD API. Locally, `npm run typecheck`, `npm test -- --reporter=dot` (9 passed), `npm run build`, and `npm run test:e2e` with `CI=true` (3 passed against demo or stubbed APIs) succeeded. |
| Infrastructure & CI/CD | `.github/workflows/backend-ci.yml`, `.github/workflows/frontend-ci.yml`, `infra/Dockerfile.backend`, `infra/Dockerfile.frontend`, `infra/docker-compose.yml`, and `docs/deployment/README.md` complete. |
| Security & Hooks | `protect-secrets` hook active and verified (`27/27 PASS`); `REQ-001`..`017` baseline business rules enforced in DB constraints, service logic, API controllers, and UI components. |

## Open blockers

- `BLK-003` is resolved for the first live slice: cash on delivery only. Online payment and recording cash collection are deferred.
- PostgreSQL verification for document numbering, transfer concurrency, and COD persistence and branch scope still needs a Docker-capable CI run.
- **Backend CI on `main` still skips every PostgreSQL test (`BUG-004`, HIGH, fix waiting for merge).** Testcontainers 1.20.5 cannot reach the runner's Docker, and the integration tests skip themselves while the job stays green. On branch `fix/BUG-004-backend-ci` (Testcontainers 1.21.4, plus a guard that fails the job on skipped integration tests), CI run `46800967777` ran all 6 PostgreSQL tests: 0 failures. See [test-strategy.md](../docs/testing/test-strategy.md).

## Next step

1. Open and merge pull requests in this order: `fix/BUG-004-backend-ci`, `chore/TASK-022-boundary-tests`, `fix/BUG-005-stock-overflow` (security review APPROVE). Confirm that `main`'s Backend CI shows 6 integration tests run, 0 skipped.
2. Then finish `TASK-018` and `TASK-019`: their PostgreSQL tests (`TEST-022`, `TEST-023`, `TEST-025`) passed on the fix branch. Do not run the new sequence migration while older application instances are still writing documents.
3. Test strategy A3, A4, A11; review TASK-020 and TASK-022.
