# FLOWER

**FlowerChain**: a management and e-commerce platform for a business that runs multiple flower shop branches (initial target: 5–30 branches). It covers the customer-facing online shop and the internal system used by head office and branch staff.

> **Status:** The live storefront checkout accepts cash on delivery and sends orders to the API-backed Live Delivery workbench. Production readiness still requires PostgreSQL integration verification. See [current state](project-management/CURRENT_STATE.md).

## Planned stack

| Area | Technology |
|---|---|
| Backend | Java 21, Spring Boot 3.x (Spring MVC, Spring Security, Spring Data JPA), Maven wrapper |
| Database | PostgreSQL, Flyway migrations |
| Frontend | React, TypeScript, Vite, Tailwind CSS: two apps (storefront, admin) in an npm workspace |
| Architecture | Modular monolith |
| Testing | JUnit 5, Mockito, Testcontainers, Playwright |
| Infrastructure | Docker, GitHub Actions |

The reasons for these choices are in [docs/adr/0001-technology-stack-and-repository-layout.md](docs/adr/0001-technology-stack-and-repository-layout.md).

## Repository layout

```
backend/              Spring Boot modular monolith
frontend/
  storefront/         Public customer shop
  admin/              Internal management for head office and branches
  packages/shared/    Shared types, API client and UI pieces
infra/                Dockerfiles (images are built in CI)
docs/                 Architecture decisions, requirements, open questions
.github/workflows/    CI pipelines
run-local.bat         Starts the whole app on a Windows machine with one double-click
```

## Prerequisites

- Git
- JDK 21 (Eclipse Temurin)
- Node.js LTS, which includes npm
- Portable PostgreSQL 16 for running the app by hand (DEC-027). The connection comes from the user environment variables `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` and `SPRING_DATASOURCE_PASSWORD`; never commit or print the password.
- Docker is **not** needed locally (DEC-015). Integration tests with Testcontainers run in GitHub Actions.

You don't need to install Maven: the backend includes the Maven wrapper (`mvnw`).

## Run the app locally (Windows)

Double-click `run-local.bat` in the repository root. It:

1. starts the local PostgreSQL server and uses the `flowerchain_dev` database;
2. installs the frontend packages on the first run (`npm ci`, needs internet);
3. opens three windows: the backend on port 18080, the storefront on 5173 and the admin app on 5174;
4. waits until the backend health check answers, then opens both apps in the browser.

| Setting | Default | Change it by setting |
|---|---|---|
| Database | `flowerchain_dev` | `FC_DB` |
| Backend port | `18080`, because another program uses 8080 on some machines | `FC_BACKEND_PORT` |

- **Stop:** close the three FlowerChain windows. Stop PostgreSQL with `run-local.bat stop`.
- **The database starts empty:** the live storefront shows no branches or products until data is added. `http://localhost:5173/?demo=1` shows the demo pages.
- **After switching branches**, Flyway may refuse to start if the dev database holds migrations that the branch does not have. The dev database holds only test data, so recreate it: drop and create `flowerchain_dev` (owner `flowerchain`) with `psql -U postgres`.

## Run the tests

| What | Command | Where it runs |
|---|---|---|
| Backend unit and Spring Modulith tests | `cd backend && ./mvnw test -B` | Locally |
| Backend full verify, including PostgreSQL integration tests | `cd backend && ./mvnw verify -B` | GitHub Actions (needs Docker) |
| Frontend type check, unit tests and build | `cd frontend && npm run typecheck && npm test && npm run build` | Locally |
| Frontend end-to-end tests | `cd frontend && npm run test:e2e` | Locally, after `npx playwright install chromium` |

## Conventions

- Never commit secrets. Keep local settings in `.env` files, which Git ignores, and commit only `.env.example`.
- Line endings are LF everywhere except `.cmd`/`.bat` files. `.gitattributes` enforces this.
- Formatting basics are set in `.editorconfig`.

## Project governance

- [CLAUDE.md](CLAUDE.md): rules for everyone working in the repo (people and Claude Code): business guardrails, conventions, security, testing, Git workflow.
- [project-management/](project-management/): roadmap, tasks, progress, decisions, blockers, bugs and current state.
- [.claude/](.claude/): Claude Code specialist agents, skills, safe permission settings and verified hooks ([hooks README](.claude/hooks/README.md)).

## Documentation

- [docs/requirements/](docs/requirements/): requirements register (REQ) and open questions
- [docs/business-analysis/](docs/business-analysis/), [docs/architecture/](docs/architecture/), [docs/adr/](docs/adr/), [docs/database/](docs/database/), [docs/api/](docs/api/), [docs/ui-ux/](docs/ui-ux/), [docs/testing/](docs/testing/), [docs/deployment/](docs/deployment/): one folder per discipline. Each README says what belongs there.
