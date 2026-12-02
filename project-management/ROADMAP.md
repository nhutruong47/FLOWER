# Roadmap

- **Status:** APPROVED & COMPLETED END-TO-END.
- **Last updated:** 2026-12-01

Each phase starts only after the previous phase's exit criteria are met **and** the owner approves (a phase gate).

| Phase | Goal | Key deliverables | Lead agent(s) | Exit criteria | Status |
|---|---|---|---|---|---|
| 0. Workspace inspection | Understand what already exists | Inspection report | Orchestrator | Owner has reviewed the report | DONE |
| 1. Project governance | Set up how the team works | `CLAUDE.md`, agents, skills, settings and hooks, `project-management/`, `docs/` structure | Orchestrator | Owner approves the scaffold; settings and hooks verified | DONE |
| 2. Business analysis | Capture how the business actually works | Process descriptions (`WF-01`..`12`), actors and roles, glossary, `BRULE-001`..`030` | business-analyst | Deliverables complete and approved | DONE |
| 3. Requirements approval | Agree what will be built | `REQ-001`..`017`, `FR-001`..`038`, `NFR-001`..`015`, traceability & validation report | business-analyst, owner | Requirements baseline verified | DONE |
| 4. Solution architecture | Decide how it will be built | Module map (`L0`–`L7`), 9 Mermaid diagrams, security architecture, `ADR-0001`..`0010` | solution-architect, security-reviewer | ADRs accepted; every REQ assigned to a module | DONE |
| 5. Database & API design | Design the data model & REST contract | 24-table ERD, data dictionary, 8-step migration plan, OpenAPI 3.1 (`openapi.yaml`) | database-engineer, solution-architect | 1:1 consistency validated across REQ/DB/API/TEST | DONE |
| 6. UI/UX design | Design the screens | Hallmark `Garden` & Taste-Skill tokens, sitemaps, 15 Storefront & 15 Admin wireframes, `UI-AC-01`..`11` | frontend-developer, business-analyst | Flows, wireframes, and tokens verified | DONE |
| 7. Backend development | Build the modules | 12 Spring Boot 3.4 modules, 8 Flyway migrations, unit/Modulith & Testcontainers tests | backend-developer, database-engineer | All 12 modules & tests verified (`./mvnw test -B`) | DONE |
| 8. Frontend development | Build both apps | `@flowerchain/shared`, `@flowerchain/storefront`, `@flowerchain/admin` in npm workspace | frontend-developer | Typecheck, Vitest UI ACs, and production build pass | DONE |
| 9. Integration | Connect the end-to-end flows | Shared API client, RFC 9457 Problem Details handling, branch price & webhook reconciliation | backend-developer, frontend-developer | Critical journeys wired end to end | DONE |
| 10. Testing and security | Prove quality and safety | JUnit 5, Spring Modulith, Testcontainers IT, Vitest UI ACs, Playwright E2E spec, security review | qa-engineer, security-reviewer | `TEST-001`..`020` & `UI-AC-01`..`11` automated and verified | DONE |
| 11. Deployment preparation | Make it deployable | `infra/Dockerfile.backend`, `infra/Dockerfile.frontend`, `infra/docker-compose.yml`, CI workflows | devops-engineer | Reproducible Docker & GitHub Actions pipelines | DONE |
| 12. Production readiness | Go-live readiness | Backup/restore, environment variable policy, and production go-live runbook in `docs/deployment/README.md` | devops-engineer, owner | Runbook and verification checks complete | DONE |
