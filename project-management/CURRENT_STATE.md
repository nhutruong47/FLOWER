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
- **Backend CI has never run a test (`BUG-004`, HIGH).** Every run since 2026-11-25 has failed about 1 second into the Maven step, before compilation (latest run `46785797037` on `31daf77`). No PostgreSQL integration test has ever run, so all `INTEGRATION` test cases are unverified. See [test-strategy.md](../docs/testing/test-strategy.md).

## Next step

1. Read the failing Backend CI step log (needs a GitHub sign-in) and fix `BUG-004`.
2. Then verify `TASK-018` and `TASK-019` on that runner before release. Do not run the new sequence migration while older application instances are still writing documents.
3. Fix `BUG-005` (`B23` answered: no limit beyond available stock). Review TASK-020 and TASK-022.
