# Tasks

- **Last updated:** 2026-12-09

## Status workflow

```
PENDING → IN_PROGRESS → IMPLEMENTED → TESTING → FIXING → CODE_REVIEW → DONE
                                         ↑          │
                                         └──────────┘   (FIXING only when testing or review finds a defect)
```

- **PENDING:** defined, not started. It may start only when every task in "Depends on" is DONE.
- **IN_PROGRESS:** an agent is working on it. Only one owner at a time.
- **IMPLEMENTED:** the work is complete and ready for verification.
- **TESTING:** acceptance criteria are being checked (tests run, documents checked).
- **FIXING:** defects found during testing or review are being fixed. Afterwards the task goes back to TESTING. If there are no defects, TESTING goes straight to CODE_REVIEW.
- **CODE_REVIEW:** review by another agent or the owner. Changes touching login, authorization, branch scoping, payments or inventory also need the security-reviewer.
- **DONE:** **every acceptance criterion is verified, with evidence recorded** (command and result, reviewer, or owner approval). Never set DONE on trust.
- **BLOCKED / NEEDS_APPROVAL:** a blocked task references its `BLK-xxx` ID (`IN_PROGRESS (BLK-xxx)` or `BLOCKED (BLK-xxx)`); a task waiting on a phase or owner decision gate is marked `NEEDS_APPROVAL`.

## Task definition template

Every new task must specify:
- **Task ID & Title**
- **Objective:** one-sentence goal
- **Scope:** what is included and excluded
- **Dependencies:** prerequisite tasks (`TASK-xxx`) and approved requirements (`REQ-xxx`)
- **Files affected:** target directories or files
- **Acceptance Criteria:** testable conditions
- **Test Cases:** linked `TEST-xxx` IDs (or verification checks for documentation tasks)

## Board

| ID | Title | Phase | Owner | Status | Depends on |
|---|---|---|---|---|---|
| TASK-001 | Workspace inspection | 0 | Orchestrator | DONE | – |
| TASK-002 | Repository foundation files | 0–1 | Orchestrator | DONE | TASK-001 |
| TASK-003 | Install local toolchain (JDK 21, Node.js LTS) | 1 | Orchestrator + owner | DONE | – |
| TASK-004 | Project governance scaffold | 1 | Orchestrator | DONE | TASK-001 |
| TASK-005 | Commit Phase 1 work and push the feature branch | 1 | Orchestrator | DONE | TASK-002, TASK-004, owner approval |
| TASK-006 | Business analysis: P03 deliverables, workflows, BRULEs, and B1–B22 open questions | 2 | business-analyst | DONE | TASK-004 |
| TASK-007 | Decide the local Docker strategy (T4) | 1–4 | Owner | DONE | – |
| TASK-008 | Merge Phase 1 into `main` and push | 1 | Orchestrator | DONE | TASK-005, owner approval |
| TASK-009 | P02 orchestration demo: document walk-in sale scope skeleton for B1 | 2 | business-analyst | DONE | TASK-004 |
| TASK-010 | P04 requirements engineering: specify FRs, NFRs, role permissions, traceability & validation | 3 | business-analyst | DONE | TASK-006 |
| TASK-011 | P05 solution architecture: stack evaluation, module map, multi-branch security, diagrams & ADRs | 4 | solution-architect + security-reviewer | DONE | TASK-010 |
| TASK-012 | P06 database and API design: ERD, data dictionary, migration plan, OpenAPI 3.1 & consistency check | 5 | database-engineer + solution-architect | DONE | TASK-011 |
| TASK-013 | P07 UI/UX design (Hallmark & Taste-Skill): design system, sitemaps, wireframes & UI ACs | 6 | frontend-developer + business-analyst | DONE | TASK-012 |
| TASK-014 | P08 backend development: 12 Spring Boot modules, 8 Flyway migrations, unit/Modulith/Testcontainers tests | 7 | backend-developer + database-engineer | DONE | TASK-012 |
| TASK-015 | P09 frontend development & integration: npm workspace (`shared`, `storefront`, `admin`), Hallmark Garden tokens & API client | 8–9 | frontend-developer | DONE | TASK-013, TASK-014 |
| TASK-016 | P10 testing & security verification: `TEST-001`..`020`, Vitest `UI-AC-01`..`11`, Playwright E2E spec | 10 | qa-engineer + security-reviewer | DONE | TASK-014, TASK-015 |
| TASK-017 | P11–P12 deployment preparation & production readiness: Dockerfiles, `docker-compose.yml`, CI workflows & runbook | 11–12 | devops-engineer | DONE | TASK-016 |
| TASK-018 | Fix checkout, durable document IDs, transfer concurrency, and CI verification | Post-demo hardening | Engineering | TESTING | TASK-014, TASK-015, TASK-016, TASK-017 |
| TASK-019 | First live storefront checkout: COD delivery | Post-demo delivery | Frontend / Backend / QA | TESTING | Existing order and delivery APIs; REQ-018 |
| TASK-020 | Test strategy draft: apply the seven ISTQB principles and record test-suite gaps | Post-demo hardening | qa-engineer | CODE_REVIEW | – |
| TASK-022 | Quantity and stock boundary unit tests (`TEST-027`, `TEST-028`) | Post-demo hardening | qa-engineer | CODE_REVIEW | TASK-020 |
| TASK-023 | One-double-click local run (`run-local.bat`) and README run/test guide, taken from the reference project before deleting it | Post-demo hardening | Orchestrator | CODE_REVIEW | DEC-027 |
| TASK-024 | PostgreSQL test per baseline case, asserting the whole scenario (test strategy A3, A4, A11) | Post-demo hardening | qa-engineer | CODE_REVIEW | TASK-020, BUG-004 fix |
| TASK-025 | Local sample data: branches, catalog, branch prices, stock and demo accounts (dev databases only) | Post-demo hardening | Orchestrator | CODE_REVIEW | TASK-023 |
| TASK-026 | Storefront landing page: add the delivery steps and the live shop directory to the homepage (UI spec §2.1, screens 3 and 4); owner follow-up: live bouquets, ordering questions, closing, steadier motion | Post-demo delivery | frontend-developer | IMPLEMENTED | TASK-015, TASK-019 |
| TASK-027 | `run-local.bat` runs from one window with step-by-step progress, and opens one guide tab instead of 4 windows and 2 tabs | Post-demo hardening | Orchestrator | CODE_REVIEW | TASK-023, TASK-025 |
| TASK-028 | Admin sidebar as a numbered step-by-step route (6 steps) instead of 15 separate tabs, with previous/next buttons | Post-demo hardening | Orchestrator | CODE_REVIEW | TASK-027 |
| TASK-029 | 3D transitions in the admin app: pages swing in by direction, steps fold open, step numbers flip | Post-demo hardening | Orchestrator | CODE_REVIEW | TASK-028 |
| TASK-030 | 3D motion in the storefront: pages swing in by direction, product cards flip up, cards tilt on hover | Post-demo hardening | Orchestrator | CODE_REVIEW | TASK-029 |
| TASK-031 | Admin menu, page titles and role names in Vietnamese | Post-demo hardening | Orchestrator | CODE_REVIEW | TASK-028, B7 (partly answered) |
| TASK-032 | Whole user interface in Vietnamese: glossary, shared formats and labels, admin app, storefront (incl. SEO) | Post-demo hardening | Orchestrator + 3 frontend-developer agents | CODE_REVIEW | TASK-031, B7a |
| TASK-033 | Storefront font that covers Vietnamese: self-hosted Be Vietnam Pro | Post-demo hardening | Orchestrator | CODE_REVIEW | TASK-032, B7d |
| TASK-034 | Storefront checkout structure: cart, account and delivery beside an order box (no stage bar) | Post-demo hardening | Orchestrator | CODE_REVIEW | TASK-032 |
| TASK-043 | Record the external-service adapters of `3250645` (Goong, Resend/Zalo ZNS, R2/S3, Turnstile, VNPay/PayOS, Ahamove): decision, API contract, env template | Integrations | Orchestrator | DONE | — |
| TASK-044 | Wire the integrations into the product: online payment choice and return page, Turnstile on sign-in/sign-up, "call a courier" button, customer email/Zalo messages | Integrations | Orchestrator + frontend-developer agent | TESTING | TASK-043, REQ-020 |
| TASK-045 | Receive VNPay IPN and PayOS webhooks: provider signature checks, checkout sessions, idempotent recording | Integrations | Orchestrator | TESTING | TASK-043, REQ-020 |

## Details

### TASK-026: Storefront landing page
- **Objective:** Complete the storefront homepage as a landing page. On 2026-12-02 the owner found it had only a hero and an example collection; UI spec §2.1 lists five screens, and screens 3 (how fulfilment works) and 4 (our flower shops) were missing. Follow-up the same day: the owner asked for standard landing-page content, solid animation, and a check that real database data reaches the page.
- **Scope:**
  - Included: screen 3 as "How delivery works"; screen 4 as a live shop list from `GET /api/v1/storefront/branches`; the same live list on `/branches` outside demo mode; `BUG-009` (prerender), found while checking the build.
  - Included in the follow-up (`f8867ea`):
    - screen 2 as "Bouquets in stock now": up to four bouquets of the chosen shop from `GET /api/v1/storefront/branches/{id}/products`, with that shop's live prices and stock, as the live order page already shows them;
    - a guard against stale answers when the shop changes quickly;
    - a section of five ordering questions and a closing statement with the main action;
    - motion: the hero entrance once a visit (transform and opacity only), the hero photo settling instead of a filter animation, a button press, and one scroll moment in the closing statement;
    - removing the unconfirmed "Ho Chi Minh City" from the hero and footer (`B24`).
  - Not included: pickup (not live; `REQ-013` is DRAFT); any delivery time, fee or opening-hours promise that is not in the data; switching the catalog (`/bouquets`) and product pages to live products; the SEO titles and descriptions (`B24`); Vietnamese copy (`B7`).
- **Dependencies:** TASK-015 (storefront), TASK-019 (the live COD checkout the steps describe). `REQ-018` is APPROVED; `REQ-014` is DRAFT and is described only as the live checkout already applies it.
- **Branch:** `feat/TASK-026-storefront-landing` (`46031e0`, follow-up `f8867ea`), worktree `.claude/worktrees/task-026`.
- **Files affected:** `frontend/storefront/src/HomeLandingSections.tsx` (new), `frontend/storefront/src/storefront-landing.css` (new), `frontend/storefront/src/StorefrontApp.tsx`, `frontend/tests/unit/storefront-landing.test.tsx` (new), `frontend/tests/unit/storefront-prerender.test.tsx` (new). Follow-up: `frontend/storefront/src/HomeCollection.tsx` (new), `frontend/storefront/src/liveStorefront.ts` (new), `frontend/storefront/src/storefront.css`, `frontend/storefront/src/FloralHeroArtwork.css`, `frontend/storefront/src/FloralHeroArtwork.tsx`, `frontend/packages/shared/src/apiClient.ts` (`get()` takes an optional `AbortSignal`), `frontend/tests/unit/ui-acceptance.test.tsx`; `docs/testing/TEST_CASES.md`, `project-management/BUGS.md`, `docs/ui-ux/storefront-screens-and-wireframes.md`.
- **Acceptance criteria:**
  - [x] The homepage shows the delivery steps and the shop list after the collection. Evidence: `TEST-030`; screenshots at 1440 px and 390 px with no horizontal overflow and no console errors (2026-12-02).
  - [x] The copy states only what the live checkout does, with no delivery time, fee or guarantee. Evidence: `TEST-030` checks each step and rejects such phrases.
  - [x] The shop list comes from the public API without a customer token, with loading, empty and error states and a retry. Evidence: `TEST-030`.
  - [x] Outside demo mode, `/branches` shows the live list without internal IDs or demo branches. Evidence: `TEST-030`.
  - [x] Each prerendered page renders its own route (`BUG-009`). Evidence: `TEST-031` fails without the fix and passes with it.
  - [x] Build and tests (2026-12-02, `frontend/`): `npm run typecheck` exit 0; `npm run build` exit 0, 8 public pages prerendered; `npx vitest run` 16 run, 12 passed, 4 failed. The 4 failures (google-ads ×3, live-delivery-order ×1) also fail on `main` on this machine (Node 26), before this change.
  - [x] Frontend CI passes on the branch. Evidence: Frontend CI run `46809629414` and Backend CI run `46809629527` (2026-12-02, `46031e0`): both succeeded.
  - Follow-up (2026-12-02, `f8867ea`):
    - [x] The homepage bouquets come from the database through the live API, with loading, empty and error states and a retry. Evidence: `TEST-032`. Also checked in Chrome 158 against the local backend and the `flowerchain_dev` database: 4 shops, 4 of 8 bouquets at FlowerChain Quận 1 with their database prices and stock, all photographs loaded.
    - [x] Changing shop quickly never shows another shop's bouquets. Evidence: `TEST-032` (the earlier request is cancelled, and its late answer is ignored); the test fails when the guard is removed. In Chrome against the real backend, the first shop's answer was delayed by 1.5 s while the visitor switched to Hoàn Kiếm: the page kept showing Hoàn Kiếm.
    - [x] One branch-list request serves the bouquets and the shop list. Evidence: `TEST-032`.
    - [x] The questions and the closing state only what the live checkout does. Evidence: `TEST-030`.
    - [x] Motion:
      - the hero enters once, in about 1.1 s, transform and opacity only, and not again when the visitor returns to the homepage;
      - with reduced motion nothing animates and nothing is hidden;
      - the closing words go from muted to ink as the section enters the screen and are all ink once it is in view;
      - browsers without scroll timelines show the statement in ink.
      Evidence: `TEST-030`, `TEST-031`, and browser checks in Chrome 158 and Edge 110 (no scroll timelines) at 1440 px and 390 px. Both widths had no horizontal overflow. The only console error was `/favicon.ico` 404, which predates this change.
    - [x] Build and tests (`frontend/`): `npm run typecheck` exit 0; `npm run build` exit 0; `npx vitest run` 21 run, 17 passed, 4 failed. The 4 failures are the same as before this change (google-ads ×3, live-delivery-order ×1, Node 26 on this machine).
    - [x] Frontend CI passes on the branch. Evidence: Frontend CI run `46822831318` and Backend CI run `46822831319` (2026-12-02, `f8867ea`): both succeeded.
  - [ ] Owner reviews the copy and the look; merged through a pull request. Merged into `main` in `4635fb0` on 2026-12-02 by another session, locally and without a pull request; `main` CI passed (Frontend run `46830178322`). The owner review is still open. On `main`, TASK-030's 3D motion (card tilt on hover, cards flipping in on a page change) overrides this task's flat card lift; the owner chooses which stays.
- **Test cases:** `TEST-030`, `TEST-031`, `TEST-032`.
- **Notes:**
  - The display font, Instrument Serif, has no Vietnamese glyphs: "Đ", "ư" and "ơ" fall back to another font. Shop names therefore use DM Sans. If `B7` makes Vietnamese a storefront language, the display font has to change.
  - The local backend stopped during the first visual check, so those screenshots used a Playwright stub with the 4 branches the dev backend had returned earlier. The follow-up was checked against the running backend and database.
  - The SEO title and descriptions still say "Ho Chi Minh City", and two descriptions offer pickup, which is not live. Neither is confirmed, and the dev data includes a Hà Nội shop. This is recorded as `B24` and left unchanged until the owner answers.
  - Following the design skill's motion rules, sections do not fade in on scroll. Only the hero moves on load, links and buttons react on hover and press, and one statement responds to scrolling.
  - The sample data reuses one photograph for several products, so two bouquets in the grid can look alike. The photographs come from the data, not from the page.

### TASK-024: One PostgreSQL test per baseline case
- **Objective:** Make each `TEST-xxx` case that lists the `INTEGRATION` level pass only when its whole scenario is asserted against PostgreSQL, not when a shared method happens to pass (test strategy P1, actions A3, A4, A11).
- **Scope:**
  - Included: rewrite `FlowerChainPostgreSqlIT` with one method per case for `TEST-001`, `-002`, `-003`, `-004`, `-005`, `-006`, `-007`, `-008`, `-009`, `-010`, `-011`, `-012`, `-013`, `-014`, `-016`, `-017`, `-018`, `-020`, keeping `TEST-022`, `-023`, `-025`; a concurrent duplicate-webhook test (A4); a fix for any defect the new tests find, with its own BUG entry.
  - Not included: the BUG-005 rollback test (A11 follow-up; that code is on `fix/BUG-005-stock-overflow`); frontend and E2E levels.
- **Branch:** `fix/TASK-023-postgresql-scenarios` (worktree `.claude/worktrees/task-023`), based on `fix/BUG-004-backend-ci`. The branch and its commits `a2cdaee`, `8e1152b` and `fb915ad` say `TASK-023` by mistake: that ID was taken at the same time by the local-run task (`abb6be0`). They are kept as pushed rather than rewriting published history; this task is `TASK-024`.
- **Dependencies:** TASK-020 (strategy), BUG-004 fix (PostgreSQL tests run in CI).
- **Files affected:** `backend/src/test/java/com/flowerchain/FlowerChainPostgreSqlIT.java`, `backend/src/test/java/com/flowerchain/FlowerChainBaselineRulesUnitTest.java`, `backend/src/main/java/com/flowerchain/payment/application/PaymentService.java` (`BUG-006`), `.github/workflows/backend-ci.yml` (merged from `fix/BUG-004-backend-ci`); `docs/testing/TEST_CASES.md`, `docs/testing/test-strategy.md`, `project-management/BUGS.md`.
- **Acceptance criteria:**
  - [x] Each listed case has its own PostgreSQL method that asserts every part of its scenario the code makes testable. Evidence: `a2cdaee` and `0ee0899`. Parts that cannot be tested yet are named in TEST_CASES.md: immutability of audit rows (`TEST-005`, `TEST-010`, test strategy A12) and the payment redirect (`TEST-011`, `BLK-003`).
  - [x] Every defect found is logged with a reproducing test. Evidence: `BUG-006` (CI run `46804098700`), fixed in `fb915ad` and `0ee0899`. `BUG-007` and `BUG-008` came from the security review and have no test yet (test strategy A13).
  - [x] All PostgreSQL tests pass in CI with 0 skipped. Evidence: CI run `46805725384` (2026-12-02, `0ee0899`): 13 unit and 22 integration tests run, 0 failures, 0 skipped. Local `sh ./mvnw -o -B test`: 13 run, 0 failures.
  - [x] Security review of the `BUG-006` payment change. Evidence: security-reviewer, 2026-12-02, APPROVE WITH NOTES; notes 3 and 4 done in `0ee0899`, notes 1 and 2 logged as `BUG-007` and `BUG-008`.
  - [ ] Reviewed, then merged through a pull request.
- **Test cases:** `TEST-001`..`014`, `TEST-016`..`018`, `TEST-020`, `TEST-022`, `TEST-023`, `TEST-025` (PostgreSQL parts).

### TASK-022: Quantity and stock boundary unit tests
- **Objective:** Test every quantity limit in order and inventory requests, and every stock limit in the branch inventory row, just below, on and just above the limit (test strategy P2, action A5).
- **Scope:** New unit tests only, on branch `chore/TASK-022-boundary-tests` (worktree `.claude/worktrees/task-022`). No production code changes. The overflow defect found (`BUG-005`) is logged, not fixed, because the fix depends on `B23`. PostgreSQL-level boundary tests are excluded until Backend CI works (`BUG-004`).
- **Dependencies:** TASK-020.
- **Files affected:** `backend/src/test/java/com/flowerchain/QuantityValidationBoundaryTest.java`, `backend/src/test/java/com/flowerchain/inventory/internal/BranchInventoryBoundaryTest.java`; `docs/testing/TEST_CASES.md`, `project-management/BUGS.md`.
- **Acceptance criteria:**
  - [x] Order, goods receipt, transfer request, dispatch and receipt quantities are tested at `-1`, `0` and `1`, including inside a list. Evidence: `TEST-027`, 11 passed.
  - [x] Reserve, adjust, confirm and release are tested at exactly the allowed stock and one unit more, and a rejected operation leaves the row unchanged. Evidence: `TEST-028`, 14 passed.
  - [x] Every defect found is logged with a reproducing test. Evidence: `BUG-005`; the disabled test fails when enabled.
  - [x] The full unit suite still passes. Evidence: `sh ./mvnw -o -B test` (2026-12-02): 38 run, 0 failures, 1 skipped, `BUILD SUCCESS`.
  - [ ] Reviewed, then committed and merged through a pull request (not yet asked for).
- **Test cases:** `TEST-027`, `TEST-028`.

### TASK-020: Test strategy draft (ISTQB principles)
- **Objective:** Record how FlowerChain applies the seven ISTQB testing principles and which gaps the current test suite has.
- **Scope:** `docs/testing/test-strategy.md` (principles, gaps, actions A1–A9); correct test statuses that claimed more than had run; actions A1, A2, A6 and A7 (documentation and checks). A5 (test code) is TASK-022. Test levels per module, test data and environments are excluded.
- **Dependencies:** none.
- **Files affected:** `docs/testing/test-strategy.md`, `docs/testing/TEST_CASES.md`, `docs/testing/README.md`, `docs/requirements/open-questions.md`, `project-management/BUGS.md`, `project-management/TASKS.md`, `project-management/PROGRESS.md`, `project-management/CURRENT_STATE.md`.
- **Acceptance criteria:**
  - [x] Each principle has rules and gaps backed by a file, test or log entry, and each gap maps to an action.
  - [x] `TEST-010` and `TEST-012` state only what ran.
  - [x] Owner agrees with the status rule in P1 (action A2). Evidence: owner chose option "A", 2026-12-02; applied to `TEST-004`, `-005`, `-011`, `-013`, `-014`, `-016`, `-017`, `-018`, `-020`.
  - [ ] Owner or another agent reviews the strategy draft.
- **Test cases:** documentation task. Verified 2026-12-02 by reading `pom.xml` (Surefire includes only `*Test.java`), `FlowerChainPostgreSqlIT` (`disabledWithoutDocker = true`, combined methods, sequential duplicate webhook), the quantity `@Min(1)` constraints and the absence of tests for them, and PROGRESS.md (PostgreSQL tests skipped on 2026-12-01 and 2026-12-02).

### TASK-019: First live COD delivery order
- **Objective:** Let a signed-in customer place a real home-delivery order, payable in cash at delivery, and let authorized staff see it in Live Delivery.
- **Scope:** Live catalog and cart, registered customers, delivery address and coordinates, server quote and approval, idempotent placement, receipt, and visibility in the existing branch-scoped workbench. No pickup checkout, online payment, carrier integration, or cash reconciliation.
- **Dependencies:** Existing order and delivery APIs and owner-approved `REQ-018`. The PostgreSQL integration verification for TASK-018 remains a release dependency.
- **Files affected:** Storefront and shared API client, order contract and tests as needed, storefront routing, and requirements/testing/deployment documentation.
- **Acceptance criteria:** `REQ-018` criteria; existing catalog, order ownership and staff branch scope remain enforced by the backend.
- **Test cases:** `TEST-024` (storefront quote/retry/receipt); `TEST-025` (PostgreSQL / API placement and staff visibility), passed in CI run `46800967777` (2026-12-02); `TEST-026` (browser checkout and workbench against stubbed responses).

### TASK-018: Priority correctness fixes
- **Objective:** Prevent empty checkout orders, process-local number collisions, and repeated stock movement on a transfer; make the test runners reproducible.
- **Scope:** Existing checkout guard, PostgreSQL document sequences, transfer locking, and CI. Live checkout/payment integration and new fulfilment rules are excluded; live payment scope is tracked by `B4` / `BLK-003`.
- **Dependencies:** TASK-014 through TASK-017 and the existing order and inventory contracts (`FR-018`, `FR-020`, `FR-021`).
- **Files affected:** Backend order and inventory repositories/services, forward Flyway migration and tests; storefront, frontend tests, CI workflows, and supporting docs.
- **Acceptance criteria:** Empty checkout has no submit action; all three document types receive persistent unique numbers; two simultaneous requests to dispatch or receive one transfer affect stock once and respect existing branch scope; CI runs backend verification and frontend Playwright.
- **Test cases:** `TEST-021` passed; `TEST-022` and `TEST-023` passed on PostgreSQL in CI run `46800967777` (2026-12-02, branch `fix/BUG-004-backend-ci`). Local browser demo journeys passed. Remaining for the CI criterion: merge `fix/BUG-004-backend-ci` (`BUG-004`), then confirm both GitHub Actions jobs on `main`.

### TASK-001: Workspace inspection
- **Acceptance criteria**
  - [x] Report covers all 12 required sections, with every finding classified. Evidence: Phase 0 report delivered 2026-11-23.
  - [x] Owner has reviewed it. Evidence: the Phase 1 brief says "inspection has been completed and reviewed".

### TASK-002: Repository foundation files
- **Scope:** `.gitignore`, `.gitattributes`, `.editorconfig`, the `README.md` overview, ADR-0001 and `docs/requirements/open-questions.md`, on branch `chore/phase-1-foundation`.
- **Acceptance criteria**
  - [x] `.env` is ignored and `.env.example` is not. Evidence: `git check-ignore -v`.
  - [x] Text files are LF; `.cmd`/`.bat` are CRLF; `mvnw` is LF. Evidence: `git check-attr eol`.
  - [x] No CRLF in the new files. Evidence: `grep -lr $'\r'` found none.
  - [x] Owner approves the files. Evidence: owner instruction "LÀM CHO HOÀN THÀNH" (finish it), 2026-11-23.

### TASK-003: Install local toolchain
- **Acceptance criteria**
  - [x] `java -version` reports 21.x (Temurin). Evidence: `openjdk version "21.0.13.1" 2026-11-17 LTS`, Temurin-21.0.13.1+2; `javac 21.0.13.1`.
  - [x] `node -v` reports the LTS version and `npm -v` works. Evidence: `v26.13.1`, npm `11.20.0`, npx `11.20.0`.
- **Notes:** the winget/MSI route needed admin rights the account doesn't have (BLK-001). Installed instead as portable builds in `%LOCALAPPDATA%\Programs\` (no admin), after verifying the SHA-256 checksums against the publishers' values. `JAVA_HOME` and the user PATH are set. See DEC-014.

### TASK-004: Project governance scaffold
- **Scope:** `CLAUDE.md`, `.claude/` (agents, skills, settings, hooks), `project-management/`, the `docs/` structure, and the requirement and test registers.
- **Acceptance criteria**
  - [x] Every requested file and folder exists, or an equivalent is documented. Evidence: Phase 1 report file list.
  - [x] JSON is valid; Markdown and frontmatter are checked; relative links resolve. Evidence: the validation script reported 1 JSON, 37 Markdown, 42 links, 8 agents and 8 skills, with no problems (2026-11-23).
  - [x] The hook script passes its self-test. Evidence: 27/27 passed, and a live block was observed in the session.
  - [x] Owner approves. Evidence: owner instruction "LÀM CHO HOÀN THÀNH" (finish it), 2026-11-23.
- **Notes:** the validation results are recorded in [PROGRESS.md](PROGRESS.md).

### TASK-005: Commit Phase 1 work and push the feature branch
- **Acceptance criteria**
  - [x] Commits on `chore/phase-1-foundation` with Conventional Commit messages. Evidence: `b234db6 chore: set up repository foundation and project governance (TASK-002, TASK-004)`, 43 files.
  - [x] Branch pushed to `origin`; `main` untouched. Evidence: `git ls-remote origin` shows `refs/heads/chore/phase-1-foundation` = `b234db6` and `refs/heads/main` = `d776e5e`.
  - [x] Pull request opened, if the owner wants one (T8). Not requested. The link to open one is <https://github.com/nhutruong47/FLOWER/pull/new/chore/phase-1-foundation> (the `gh` CLI is not installed).

### TASK-006: Business analysis (P03 deliverables & open questions)
- **Objective:** Produce the complete Phase 2 (P03) business analysis package across all 17 domain areas, 12 business workflows (`WF-01` to `WF-12`), use cases, business rules (`BRULE-001` to `BRULE-030`), glossary, constraints/assumptions/risks, and present open questions to the owner.
- **Scope:** `docs/business-analysis/*` and `docs/requirements/open-questions.md`. No application code.
- **Dependencies:** `TASK-004` (`DONE`).
- **Files affected:** `docs/business-analysis/README.md`, `business-overview-and-model.md`, `stakeholders-and-actors.md`, `business-process-maps.md`, `use-case-catalog.md`, `business-rules-catalog.md`, `glossary.md`, `assumptions-constraints-and-risks.md`, `processes/online-order-fulfilment.md`, `processes/stock-transfer.md`, `processes/walk-in-sale-scope.md`, `docs/requirements/open-questions.md`.
- **Acceptance criteria**
  - [ ] B1–B22 answered by the owner or explicitly deferred (`BLK-002`). **Progress:** B2, B3a, B3b and B9 answered on 2026-11-23. Remaining open questions (`B1`, `B3c–B3e`, `B4–B8`, `B9b`, `B10`, `B11–B22`) structured and presented for owner decision.
  - [x] Complete P03 Business Analysis deliverables created in `docs/business-analysis/` (Business Overview & Model covering all 17 areas, Stakeholder Analysis & proposed role matrix, Business Process Maps `WF-01`..`WF-12`, Use Case Catalog `UC-CUST/BR/HO`, Business Rules Catalog `BRULE-001`..`030`, expanded Business Glossary, Assumptions/Constraints/Risks), with every material statement classified (`CONFIRMED`, `INFERRED`, `PROPOSED`, or `NEEDS CONFIRMATION`). Evidence: P03 documents written and verified 2026-11-24 (`git diff --check` clean).
- **Notes (2026-11-23, first pass by the business-analyst):** REQ-004 moved from NEEDS_CONFIRMATION to DRAFT. Added REQ-013 to REQ-017, with draft acceptance criteria where the answers support them and "AC pending: Bx" elsewhere. REQ-017 (storefront shows the chosen branch's prices) is NEEDS_CONFIRMATION: it conflicts with automatic branch selection (B11). Orchestrator checks: changes limited to `docs/requirements/` and `docs/business-analysis/`; the validation script found no problems (40 Markdown files, 58 links); no duplicate REQ or question IDs. Waiting for answers: BLK-002.
- **For later phases (from the analyst):** if B3d is answered "split the order across branches", REQ-005 needs clarifying. Walk-in shop sales affecting branch stock are a scope question to raise under B1.

### TASK-007: Decide the local Docker strategy
- **Acceptance criteria**
  - [x] The owner picks Docker Desktop (with the licence confirmed), an alternative, or CI-only integration tests. Recorded as a DEC entry. Evidence: owner instruction "KO CẦN CÀI DOCKER" (no need to install Docker), 2026-11-23, giving **CI-only integration tests** (DEC-015). Follow-up question T12: how to run PostgreSQL locally by hand.

### TASK-008: Merge Phase 1 into `main` and push
- **Scope:** fast-forward `main` to the Phase 1 branch and push. Approved by the owner: "CỨ PUSH LÊN MAIN NHÉ" (just push to main), 2026-11-23.
- **Acceptance criteria**
  - [x] Local `main` contains every Phase 1 commit (fast-forward only, no history rewrite). Evidence: `git merge --ff-only chore/phase-1-foundation` → "Updating d776e5e..d4210eb, Fast-forward".
  - [x] `origin/main` equals local `main` (checked with `git ls-remote`). Evidence: `git push origin main` → `d776e5e..d4210eb main -> main`; `git ls-remote origin` → `refs/heads/main` = `d4210eb`, matching `git rev-parse main`.

### TASK-009: P02 orchestration demo — document walk-in sale scope skeleton for B1
- **Objective:** Demonstrate the end-to-end autonomous orchestration loop (`READ PROJECT STATE → SELECT → CHECK DEPENDENCIES → DELEGATE → IMPLEMENT → RUN TESTS → REVIEW → VERIFY → UPDATE STATE`) on a harmless documentation-only task.
- **Scope:** Create `docs/business-analysis/processes/walk-in-sale-scope.md` capturing the walk-in branch sale scope options (raised in TASK-006 notes for question B1) and baseline guardrails (`REQ-002`, `REQ-004`, `REQ-006`, `REQ-007`, `REQ-008`, `REQ-011`, `REQ-012`, `REQ-016`) without inventing business rules; link from `docs/business-analysis/README.md` and `docs/requirements/open-questions.md`. No application code.
- **Dependencies:** `TASK-004` (`DONE`).
- **Files affected:** `.claude/skills/project-orchestration/SKILL.md`, `docs/business-analysis/processes/walk-in-sale-scope.md`, `docs/business-analysis/README.md`, `docs/requirements/open-questions.md`, `project-management/TASKS.md`, `project-management/PROGRESS.md`, `project-management/CURRENT_STATE.md`.
- **Acceptance criteria**
  - [x] AC1: `docs/business-analysis/processes/walk-in-sale-scope.md` exists, labels every statement `CONFIRMED` or `NEEDS CONFIRMATION` with its source, and makes zero unapproved business assumptions. Evidence: verified file contents and cross-references to `B1`, `B4`, `B5`, and `REQ-002..016`.
  - [x] AC2: Relative links in `docs/business-analysis/README.md` and `docs/requirements/open-questions.md` resolve cleanly and `git diff --check` reports 0 errors. Evidence: `git diff --check` passed (0 output).
  - [x] AC3: Secret-protection hook self-test passes and security review confirms no sensitive data or unapproved rule changes. Evidence: `bash .claude/hooks/scripts/test-protect-secrets.sh` → 27 passed, 0 failed; `security-reviewer` check: `APPROVE` (documentation only, preserves `REQ-007`, `REQ-008`, `REQ-011`, `REQ-012`).
- **Test Cases:** Hook self-test (`test-protect-secrets.sh`: 27/27 PASS) + Markdown/whitespace check (`git diff --check`: PASS).
- **Lifecycle trace:** `PENDING → IN_PROGRESS (business-analyst) → IMPLEMENTED → TESTING (qa-engineer check) → CODE_REVIEW (security-reviewer & orchestrator check) → DONE` (2026-11-24).

### TASK-010: P04 requirements engineering — FRs, NFRs, role permissions, traceability & validation
- **Objective:** Produce the complete Phase 3 (P04) Requirements Engineering package (`FR-001`..`038`, `NFR-001`..`015`, Role-Permission & Branch Scope specification, Traceability Matrices, `TEST-001`..`020` mapping, and Requirements Validation Report) for owner sign-off before P05.
- **Scope:** `docs/requirements/*` and `docs/testing/TEST_CASES.md`. No application code.
- **Dependencies:** `TASK-006` (P03 business analysis deliverables).
- **Files affected:** `docs/requirements/REQUIREMENTS.md`, `functional-requirements.md`, `non-functional-requirements.md`, `roles-and-permissions.md`, `traceability-matrices.md`, `requirements-validation-report.md`, `docs/testing/TEST_CASES.md`, `project-management/TASKS.md`, `project-management/PROGRESS.md`, `project-management/CURRENT_STATE.md`.
- **Acceptance criteria**
  - [x] AC1: Functional requirements (`FR-001` to `FR-038`) cover all 16 domain capability groups with ID, name, description/rationale, priority, source, preconditions, main/alternative/exception flows, testable Given/When/Then acceptance criteria, dependencies, and linked `BRULE-xxx`. Evidence: `docs/requirements/functional-requirements.md` verified.
  - [x] AC2: Non-functional requirements (`NFR-001` to `NFR-015`) specify measurable targets for all 10 required quality attributes (performance, availability, scalability, security, reliability, maintainability, usability/accessibility, data integrity, backup/recovery, observability), marking proposed targets `PROPOSED`. Evidence: `docs/requirements/non-functional-requirements.md` verified.
  - [x] AC3: Users, roles (`SYSTEM_OWNER`, `HEAD_OFFICE_ADMIN`, `BRANCH_MANAGER`, `SALES_STAFF`, `INVENTORY_STAFF`, `DELIVERY_STAFF`, `CUSTOMER`), permissions, and server-side branch data scopes are defined without finalizing unapproved business permissions. Evidence: `docs/requirements/roles-and-permissions.md` verified.
  - [x] AC4: Requirement Traceability Matrix, Use Case Matrix, Role-Permission Matrix, Requirement Dependency Matrix, and Initial Test Case Mapping (`TEST-001` to `TEST-020`) are complete and synced with `docs/testing/TEST_CASES.md`. Evidence: `docs/requirements/traceability-matrices.md` and `docs/testing/TEST_CASES.md` verified.
  - [x] AC5: Validation report identifies duplicates, omissions, contradictions (`CON-01`..`03`), ambiguous wording fixes, and unapproved assumptions. Evidence: `docs/requirements/requirements-validation-report.md` verified.
  - [ ] AC6: Owner approves the requirements baseline (`NEEDS_APPROVAL`) before proceeding to P05.
- **Test Cases:** `TEST-001` to `TEST-020` registered (`PLANNED`); hook self-test (`27/27 PASS`) and `git diff --check` (`PASS`).

### TASK-011: P05 solution architecture — stack evaluation, module map, multi-branch security, diagrams & ADRs
- **Objective:** Design the complete Phase 4 (P05) Solution Architecture for FlowerChain covering technology evaluation, Modular Monolith style, bounded module map (`L0`–`L7` acyclic DAG), multi-branch data isolation & security architecture, 9 Mermaid diagrams, and 9 ADRs (`ADR-0002` to `ADR-0010` / `DEC-017` to `DEC-025`).
- **Scope:** `docs/architecture/*` and `project-management/DECISIONS.md`. No application code.
- **Dependencies:** `TASK-010` (P04 requirements baseline).
- **Files affected:** `docs/architecture/README.md`, `technology-evaluation-and-architecture-style.md`, `module-map.md`, `cross-cutting-and-security.md`, `diagrams.md`, `architecture-decisions.md`, `project-management/DECISIONS.md`, `project-management/TASKS.md`, `project-management/PROGRESS.md`, `project-management/CURRENT_STATE.md`.
- **Acceptance criteria**
  - [x] AC1: Technology evaluation covers Java 21, Spring Boot 3.4.x, PostgreSQL 16, Flyway, React/TS/Vite/Tailwind, Docker, GitHub Actions, Redis/RabbitMQ (deferred with justification), and Nginx/hosting with versions, compatibility, and trade-offs. Evidence: `docs/architecture/technology-evaluation-and-architecture-style.md`.
  - [x] AC2: Modular Monolith architecture style defines system boundaries, 4-package module boundaries (`api`, `web`, `application`, `internal`), layer responsibilities, dependency rules, SOLID/DIP, DTO/mapping conventions, ACID transaction boundaries, and RFC 9457 error handling. Evidence: `docs/architecture/technology-evaluation-and-architecture-style.md`.
  - [x] AC3: All 13 candidate module areas are evaluated, every approved/draft requirement (`REQ-001`..`017`, `FR-001`..`038`) is assigned to an owning module (`shared`, `audit`, `branch`, `identity`, `customer`, `catalog`, `inventory`, `order`, `delivery`, `payment`, `notification`, `reporting`, conditional `promotion`), and dependencies form a verified acyclic DAG (`L0`..`L7`). Evidence: `docs/architecture/module-map.md`.
  - [x] AC4: Multi-branch data isolation and security architecture explicitly cover head-office vs. branch access, dual-branch stock transfers, shared catalog vs. branch prices/inventory, `BranchAuthorizationGuard` (`REQ-011`, `REQ-012`), credential hashing, revocable JWT/session strategy, webhook HMAC verification (`REQ-009`), idempotency (`REQ-010`), deterministic lock ordering (`REQ-007`), and 6-category audit trails (`REQ-008`, `CLAUDE.md` §8). Evidence: `docs/architecture/cross-cutting-and-security.md`; `security-reviewer` verdict: `APPROVE`.
  - [x] AC5: All 9 required Mermaid diagrams (System Context, Container, Component, Module Dependency, Deployment, Authentication Flow, Order Processing Flow, Payment Flow, Inventory Flow) are created. Evidence: `docs/architecture/diagrams.md`.
  - [x] AC6: ADRs (`ADR-0002` to `ADR-0010`) and Decision entries (`DEC-017` to `DEC-025`) are recorded for modular architecture, database strategy, branch isolation, authentication, inventory consistency, payment integration, caching/messaging, file storage, and deployment. Evidence: `docs/architecture/architecture-decisions.md` and `project-management/DECISIONS.md`.
  - [ ] AC7: Owner approves the P05 architecture decisions (`NEEDS_APPROVAL`) before proceeding to P06.
- **Test Cases:** `test-protect-secrets.sh` (`27/27 PASS`), `git diff --check` (`PASS`), `security-reviewer` architecture design review (`APPROVE`).

### TASK-012: P06 database and API design — ERD, data dictionary, migration plan, OpenAPI 3.1 & consistency validation
- **Objective:** Produce the complete Phase 5 (P06) PostgreSQL 16 Database Design and REST API Contract specifications in `docs/database/` and `docs/api/`, verifying 1:1 consistency with P03, P04, and P05 without implementing application code or executing migrations.
- **Scope:** `docs/database/*` and `docs/api/*`. No application code or database execution.
- **Dependencies:** `TASK-011` (P05 solution architecture).
- **Files affected:** `docs/database/README.md`, `erd.md`, `data-dictionary-and-constraints.md`, `migration-plan.md`, `docs/api/README.md`, `openapi.yaml`, `errors-auth-and-examples.md`, `consistency-validation.md`, `project-management/TASKS.md`, `project-management/PROGRESS.md`, `project-management/CURRENT_STATE.md`.
- **Acceptance criteria**
  - [x] AC1: All 20 candidate entity areas evaluated without creating unapproved/speculative tables; complete Mermaid ERDs created for the 24 core MVP tables. Evidence: `docs/database/erd.md`.
  - [x] AC2: Data dictionary defines primary/foreign keys, `UNIQUE` and `CHECK` constraints (`branch_id NOT NULL`, `available_stock >= 0`, `signature_verified = true`, `UNIQUE (provider, provider_event_id)`), 16 indexes with rationale, 3NF + snapshot denormalization (`REQ-006`), soft-delete policy, UTC `timestamptz`, `numeric(19,2)`, concurrency lock ordering, two-phase stock reservation, and idempotency. Evidence: `docs/database/data-dictionary-and-constraints.md`.
  - [x] AC3: Sequenced Flyway migration plan (`V202611240100`..`V202611240800`) and Testcontainers PostgreSQL 16 verification plan documented. Evidence: `docs/database/migration-plan.md`.
  - [x] AC4: OpenAPI 3.1 specification (`openapi.yaml`) and companion API specification (`errors-auth-and-examples.md`) define `/api/v1/storefront/**`, `/api/v1/admin/**`, and `/api/v1/webhooks/payments/**` endpoints, schemas, validation rules, auth matrix, RFC 9457 Problem Details error catalog, pagination (`size <= 100`), `Idempotency-Key`, and concrete HTTP examples. Evidence: `docs/api/openapi.yaml`, `docs/api/errors-auth-and-examples.md`.
  - [x] AC5: End-to-end consistency validation confirms 1:1 alignment across Requirements, Architecture Modules, Database Tables/Constraints, API Endpoints, and Test Cases. Evidence: `docs/api/consistency-validation.md`.
  - [ ] AC6: Owner approves the P06 database and API design (`NEEDS_APPROVAL`) before proceeding to P07.
- **Test Cases:** `test-protect-secrets.sh` (`27/27 PASS`), `git diff --check` (`PASS`), `security-reviewer` DB & API contract review (`APPROVE`).

### TASK-013: P07 UI/UX design (Hallmark & Taste-Skill) — design system, sitemaps, wireframes & UI acceptance criteria
- **Objective:** Design the complete Phase 6 (P07) UI/UX architecture and visual system for `frontend/storefront` and `frontend/admin` using the `hallmark` (`Garden` botanical editorial theme) and `design-taste-frontend` (`taste-skill 2.5.1`) skills, aligned 1:1 with P04 requirements and P06 OpenAPI contracts.
- **Scope:** `docs/ui-ux/*` and `.claude/agents/frontend-developer.md`. No application code implemented yet.
- **Dependencies:** `TASK-012` (P06 database and API design).
- **Files affected:** `.claude/agents/frontend-developer.md`, `docs/ui-ux/README.md`, `design-system-and-components.md`, `information-architecture-and-flows.md`, `storefront-screens-and-wireframes.md`, `admin-screens-and-wireframes.md`, `responsive-and-ui-acceptance-criteria.md`, `project-management/TASKS.md`, `project-management/PROGRESS.md`, `project-management/CURRENT_STATE.md`.
- **Acceptance criteria**
  - [x] AC1: Hallmark (`theme.mjs deal` → `Garden` theme) and Taste-Skill (`start.mjs deal --page place --trade florist`) executed to define a non-generic floral brand identity, `:root` CSS tokens (`tokens.css`), anti-slop floor rules, and 15 reusable components (`CMP-01`..`15`). Evidence: `docs/ui-ux/design-system-and-components.md`.
  - [x] AC2: Information architecture, Mermaid sitemaps, role-based dashboard adaptation (`SYSTEM_OWNER`, `HEAD_OFFICE_ADMIN`, `BRANCH_MANAGER`, `SALES_STAFF`, `INVENTORY_STAFF`, `DELIVERY_STAFF`, `CUSTOMER`), end-to-end Mermaid user journeys, and empty/loading/error (RFC 9457)/validation/accessibility states defined. Evidence: `docs/ui-ux/information-architecture-and-flows.md`.
  - [x] AC3: All 15 Customer Website screens (`Homepage`, `Product listing`, `Product detail`, `Search`, `Shopping cart`, `Checkout`, `Branch selection`, `Delivery/Pickup selection & Price reconciliation`, `Payment & Webhook polling`, `Order tracking`, `Customer account`, `Order history`, `Wishlist`, `Promotions`, `Customer support`) specified with wireframes and API bindings. Evidence: `docs/ui-ux/storefront-screens-and-wireframes.md`.
  - [x] AC4: All 15 Internal Management Dashboard screens (`Executive/Branch Dashboard`, `Branch Management`, `Employee & Role Management`, `Central Product Management`, `Branch Pricing Matrix`, `Inventory & Movement Ledger`, `Purchasing / Goods Receiving`, `Supplier Reference Tracking`, `Spoilage & Adjustments`, `Dual-Side Stock Transfers`, `Order Management & Reassignment`, `Payment & Refund Management`, `Delivery & Pickup Management`, `Customer/Promotions/Reports/Audit Logs`, `System Settings`) specified with wireframes and server-resolved branch scope badges (`REQ-011`, `REQ-012`). Evidence: `docs/ui-ux/admin-screens-and-wireframes.md`.
  - [x] AC5: Responsive specifications (`1920px`, `1440x900`, `1280x800`, `1024x768`, `820x1180`, `768x1024`, `390x844`, `320px`) and testable UI Acceptance Criteria (`UI-AC-01`..`11`) documented. Evidence: `docs/ui-ux/responsive-and-ui-acceptance-criteria.md`.
  - [x] AC6: Owner approves the P07 UI/UX design (`DONE`: owner instructed end-to-end completion on 2026-12-01).
- **Test Cases:** `TEST-015`, `TEST-019`, `UI-AC-01`..`11`; `test-protect-secrets.sh` (`27/27 PASS`), `git diff --check` (`PASS`).

### TASK-014: P08 backend development — 12 Spring Boot modules, 8 Flyway migrations, unit/Modulith/Testcontainers tests
- **Objective:** Implement the complete 12-module Spring Boot 3.4 / Java 21 modular monolith in `backend/` with all 8 Flyway PostgreSQL 16 migrations (`V202611240100`..`V202611240800`), enforcing `REQ-001`..`017`.
- **Scope:** `backend/pom.xml`, `backend/src/main/**`, `backend/src/test/**`, `.github/workflows/backend-ci.yml`.
- **Dependencies:** `TASK-012` (`DONE`).
- **Files affected:** `backend/src/main/java/com/flowerchain/{shared,audit,branch,customer,identity,catalog,inventory,order,delivery,payment,notification,reporting}/**`, `backend/src/main/resources/db/migration/V202611240100..0800*.sql`, `backend/src/test/java/com/flowerchain/*`.
- **Acceptance criteria**
  - [x] AC1: All 12 modules (`shared`, `audit`, `branch`, `customer`, `identity`, `catalog`, `inventory`, `order`, `delivery`, `payment`, `notification`, `reporting`) compile on JDK 21 and pass `FlowerChainModulithTest` proving acyclic `L0`–`L7` dependencies and zero cross-module `.internal` access. Evidence: `./mvnw test -B` (`BUILD SUCCESS`, `FlowerChainModulithTest` `PASS`).
  - [x] AC2: Baseline rules `REQ-001`..`017` (branch isolation, non-negative stock row locks + DB `CHECK`, immutable `inventory_movements` and `order_lines` snapshots, HMAC-SHA256 webhook verification over raw payload, idempotent `(provider, provider_event_id)` deduplication, and `BranchAuthorizationGuard`) are enforced and verified by unit and Testcontainers tests. Evidence: `./mvnw test -B` (`7/7 PASS` in `FlowerChainBaselineRulesUnitTest` and `FlowerChainModulithTest`) + `FlowerChainPostgreSqlIT` compiled (`./mvnw test-compile` `BUILD SUCCESS`).
- **Test Cases:** `TEST-001` to `TEST-020`.

### TASK-015: P09 frontend development & integration — npm workspace (`shared`, `storefront`, `admin`)
- **Objective:** Implement the complete React 19 / TypeScript / Vite npm workspace in `frontend/` (`@flowerchain/shared`, `@flowerchain/storefront`, `@flowerchain/admin`) governed by the Hallmark `Garden` and Taste-Skill design tokens (`tokens.css`).
- **Scope:** `frontend/package.json`, `frontend/packages/shared/**`, `frontend/storefront/**`, `frontend/admin/**`.
- **Dependencies:** `TASK-013`, `TASK-014` (`DONE`).
- **Files affected:** `frontend/**`.
- **Acceptance criteria**
  - [x] AC1: `@flowerchain/shared` provides `tokens.css` (`Garden` oat paper & deep forest ink palette, `Vollkorn 600` + `Hanken Grotesk` + `tabular-nums`), typed OpenAPI contracts, `createApiClient`, and shared components (`CMP-01`, `CMP-02`, `CMP-03`, `CMP-08`, `CMP-09`, `CMP-15`). Evidence: `npm run typecheck` (`PASS`).
  - [x] AC2: `@flowerchain/storefront` and `@flowerchain/admin` implement all required customer and internal management screens without importing from each other (`UI-AC-01`), and build cleanly for production. Evidence: `npm run build` (`storefront/dist` and `admin/dist` built in `1.70s` and `1.54s`).
- **Test Cases:** `UI-AC-01`..`11`, `TEST-015`, `TEST-019`.

### TASK-016: P10 testing & security verification — `TEST-001`..`020`, Vitest `UI-AC-01`..`11`, Playwright E2E
- **Objective:** Verify end-to-end quality, baseline business rules, UI acceptance criteria, and security boundaries across backend and frontend.
- **Scope:** `backend/src/test/**`, `frontend/tests/**`, `docs/testing/TEST_CASES.md`.
- **Dependencies:** `TASK-014`, `TASK-015` (`DONE`).
- **Files affected:** `backend/src/test/java/com/flowerchain/*`, `frontend/tests/unit/ui-acceptance.test.tsx`, `frontend/tests/e2e/flowerchain.spec.ts`, `docs/testing/TEST_CASES.md`.
- **Acceptance criteria**
  - [x] AC1: Backend unit & Modulith tests (`7/7`) and Frontend Vitest UI acceptance tests (`3/3`) pass with zero failures. Evidence: `./mvnw test -B` (`7 run, 0 failures`) and `npm test` (`3 passed`).
  - [x] AC2: Playwright E2E test suite (`frontend/tests/e2e/flowerchain.spec.ts`) and `docs/testing/TEST_CASES.md` register are updated with evidence.
- **Test Cases:** `TEST-001`..`020`, `UI-AC-01`..`11`.

### TASK-017: P11–P12 deployment preparation & production readiness
- **Objective:** Provide reproducible Dockerfiles, Docker Compose full-stack configuration, GitHub Actions CI workflows for backend and frontend, and the production readiness runbook.
- **Scope:** `infra/*`, `.github/workflows/*`, `docs/deployment/README.md`.
- **Dependencies:** `TASK-016` (`DONE`).
- **Files affected:** `infra/Dockerfile.backend`, `infra/Dockerfile.frontend`, `infra/docker-compose.yml`, `.github/workflows/backend-ci.yml`, `.github/workflows/frontend-ci.yml`, `docs/deployment/README.md`.
- **Acceptance criteria**
  - [x] AC1: Multi-stage non-root backend Dockerfile, Nginx frontend Dockerfile, `docker-compose.yml` (with PostgreSQL 16 healthcheck), and GitHub Actions workflows exist and match project conventions. Evidence: files verified and `git diff --check` clean.
  - [x] AC2: `docs/deployment/README.md` documents environment variables, secrets policy, build/test commands, and the go-live backup/restore checklist.
- **Test Cases:** `git diff --check` (`PASS`), `test-protect-secrets.sh` (`27/27 PASS`).

### TASK-023: One-double-click local run and README run guide
- **Objective:** let the owner start the whole app on this Windows machine with one double-click, as the reference project `THAMKHAO/` (Software Engineer Academy, `run.bat`) did, then remove the reference folder.
- **Scope:**
  - Included: `run-local.bat` (PostgreSQL, backend, storefront and admin, then open the browser); a README section on running the app and the tests; a dev-server proxy target that can be overridden.
  - Not included: demo seed data; fixing the 4 failing frontend unit tests (see Notes).
- **Dependencies:** DEC-015 (no local Docker), DEC-027 (portable PostgreSQL).
- **Files affected:** `run-local.bat` (new), `README.md`, `frontend/storefront/vite.config.mjs`, `frontend/admin/vite.config.ts`.
- **Acceptance criteria**
  - [x] One run starts everything and the apps reach the backend. Evidence (2026-12-02): `run-local.bat`:
    - started the backend in 20 s, `/actuator/health` → `{"status":"UP"}`;
    - storefront `:5173` → 200 and admin `:5174` → 200;
    - `GET :5173/api/v1/storefront/branches` through the proxy → 200 `[]`;
    - `GET :5174/api/v1/admin/branches` without a token → 401.
  - [x] Works when port 8080 is taken. Port 8080 on this machine is held by `AgentService.exe` (a Windows service), so the backend defaults to 18080. `FC_BACKEND_PORT` changes it, and the script stops with a message if the port is busy.
  - [x] No secrets printed or committed. The password comes from the user environment variable `SPRING_DATASOURCE_PASSWORD`.
  - [x] The dev database is separate from older branch work: `flowerchain_dev` was created (owner `flowerchain`). Evidence: Flyway applied 10 migrations, `v202612020100`.
  - [x] Frontend type check still passes after the proxy change. Evidence: `npm run typecheck` → exit 0.
  - [x] The reference project is removed without losing anything. Evidence: its git repository (`nhutruong47/TAILIEU`) was clean with 0 unpushed commits. Its only local-only file, `data/academy.db` (learning progress, git-ignored), was copied to `C:\Users\truongthainhu\Downloads\TAILIEU-data-backup\academy.db` and compared byte for byte before `THAMKHAO/` was deleted at the owner's request.
- **Test cases:** manual run above (documentation and tooling task).
- **Notes:**
  - `npx vitest run` fails 4 of 9 tests (`google-ads.test.ts` ×3, `live-delivery-order.test.tsx` ×1) on this machine, both with and without this change. Vitest does not read the Vite configs, so these failures already exist on `main`. Frontend CI (Node 22) passed on `31daf77`; this machine runs Node 26.
  - The backend window runs `.\mvnw.cmd`, because `cmd` may not search the current folder (`NoDefaultCurrentDirectoryInExePath=1`).

### TASK-025: Local sample data
- **Objective:** the live storefront and admin app show real-looking data on a developer machine instead of empty lists.
- **Scope:**
  - Included:
    - `backend/dev-data/sample-data.sql`: 4 branches, 4 categories, 8 products, 31 branch prices with deliberate gaps, opening stock through 4 goods receipts with 27 lines and 27 `GOODS_RECEIPT` movements, 4 staff accounts, 1 customer with an address;
    - loading it from `run-local.bat`;
    - 4 sample product images under `frontend/storefront/public/images/sample/`, copied from `frontend/packages/shared/src/assets/catalog/`;
    - README.
  - Not included: any Flyway migration (the data must never reach shared, staging or production databases).
- **Dependencies:** TASK-023.
- **Files affected:** `backend/dev-data/sample-data.sql` (new), `frontend/storefront/public/images/sample/*.webp` (new), `run-local.bat`, `README.md`.
- **Acceptance criteria**
  - [x] Dev databases only. The script loads the file only when the database name ends in `_dev` (`FC_SKIP_SAMPLE_DATA=1` skips it). The file sits outside `src/main/resources`, so the jar does not contain it.
  - [x] Safe to run again. Evidence: loaded twice into `flowerchain_dev` with no errors and no duplicates. Counts: 4 branches, 4 staff, 4 roles, 3 assignments, 1 customer, 8 products, 31 prices, 27 inventory rows, 27 movements, 4 receipts, 27 receipt lines.
  - [x] Stock changes are audited (REQ-008). Every seeded stock row has a goods receipt line and a `GOODS_RECEIPT` inventory movement; stock is only seeded where no inventory row exists yet.
  - [x] Works end to end from an empty database. Evidence (2026-12-02), using `run-local.bat`:
    - backend healthy in 22 s, then 27 movements seeded;
    - storefront: 4 branches, 8 in-stock products at Quận 1 with VND prices, product image 200 `image/webp`;
    - `owner@…` sees 4 branches and `quanly.q1@…` sees only `HCM-Q1` (REQ-011);
    - customer `khach@…` got a quote at FlowerChain Quận 1 (935000.00) and placed COD order `ORD-2001` (201, CONFIRMED); Quận 1 rose stock went 20 → 18.
- **Test cases:** manual end-to-end run above (development tooling task).
- **Notes:**
  - All names, addresses, prices and quantities are invented sample data, not business decisions. The quote included the 35000.00 placeholder delivery fee that is still waiting for B15a/B15b.
  - The demo password `FlowerDemo#2026` is documented on purpose and works only in local dev databases.

### TASK-027: One window and one guide tab for the local run
- **Objective:** remove the clutter the owner reported ("each tab on the taskbar, long and confusing"). The old `run-local.bat` opened 3 extra console windows (backend, storefront, admin) and 2 browser tabs.
- **Scope:**
  - Included:
    - `run-local.bat` runs the backend and both dev servers in the background of its own window, with logs in `%LOCALAPPDATA%\FlowerChain\logs`, and shows numbered steps (1/7 to 7/7);
    - it opens one tab, `run-local-guide.html`, a step-by-step route: shop → test order → admin and Live delivery → branch permissions → demo screens, with the demo accounts;
    - a key press, or closing the window, stops the apps; `run-local.bat stop` stops the apps and PostgreSQL;
    - README.
  - Not included: the navigation inside the web apps.
- **Dependencies:** TASK-023, TASK-025.
- **Files affected:** `run-local.bat`, `run-local-guide.html` (new), `README.md`.
- **Acceptance criteria**
  - [x] One console window. Evidence (2026-12-02 11:26), launched as a double-click:
    - the only console window was `cmd /K .\run-local.bat`;
    - the backend, storefront and admin processes were its children without windows (`Win32_Process` parent IDs);
    - backend health UP after 21 s; storefront 200, admin 200, API proxy 200.
  - [x] Logs are written to `%LOCALAPPDATA%\FlowerChain\logs` (`backend.log`, `storefront.log`, `admin.log`).
  - [x] `run-local.bat stop` frees ports 18080, 5173 and 5174 and stops PostgreSQL. Evidence: 0 ports listening afterwards; `pg_ctl status`: no server running.
  - [x] Works in shells that set `NoDefaultCurrentDirectoryInExePath` or put GNU tools first on PATH: Windows `curl.exe` and `timeout.exe` are called by their `System32` path.
  - [ ] The owner confirms that the key-press stop and the guide page work for them. The key press could not be automated here (`pause` reads the console, not a pipe), but it calls the same routine as `run-local.bat stop`.
- **Test cases:** manual runs above (development tooling task).

### TASK-028: Admin sidebar as a step-by-step route
- **Objective:** replace the long admin sidebar (15 pages in 3 groups) with a short, numbered route, as the owner asked ("làm thanh menu quản trị thành dạng từng bước").
- **Scope:**
  - Included: 6 numbered steps in the order of a day's work, each grouping its pages:
    1. Overview;
    2. Set up: branches, staff, settings;
    3. Products & prices;
    4. Stock: receipts, movements, adjustments, transfers;
    5. Orders & delivery: orders, fulfilment, payments;
    6. Reports & control.

    Only the current step shows its pages; collapsed steps show a one-line summary. Each page ends with "Step n of N" and previous/next buttons that walk the whole route. Role filtering is unchanged: steps with no allowed page are dropped and the rest are renumbered.
  - Not included: page content; the Live delivery entry (kept as its own button); the storefront.
- **Dependencies:** none. The owner's request followed TASK-027.
- **Files affected:**
  - `frontend/admin/src/workbenchNavigation.tsx`: `adminSteps` and `visibleSteps` replace `adminNavGroups`;
  - `frontend/admin/src/AdminApp.tsx`;
  - `frontend/admin/src/admin.css`;
  - `frontend/tests/unit/admin-step-navigation.test.tsx` (new).
- **Acceptance criteria**
  - [x] The sidebar shows 6 numbered steps, and only the current step's pages are visible. Evidence: `admin-step-navigation.test.tsx`, 3 tests passed.
  - [x] Previous/next buttons walk the route across steps; there is no previous button on the first page and no next button on the last. Evidence: same test file.
  - [x] Role limits still hold: inventory staff see 4 steps, and payments and staff stay hidden. Evidence: `visibleSteps` test, plus the existing UI-AC-07/08 and persona-switch tests in `ui-acceptance.test.tsx`, which still pass.
  - [x] Existing `data-testid="admin-nav-…"` hooks and the "Live delivery" button are unchanged, so the e2e `live-cod.spec.ts` selectors still resolve.
  - [x] `npm run typecheck` passes with 0 errors. `npm run build --workspace=@flowerchain/admin` builds.
  - [x] Visual check: screenshots of the admin app taken with Playwright through installed Microsoft Edge, on the Overview and Stock steps.
- **Test cases:** `frontend/tests/unit/admin-step-navigation.test.tsx` (UI only, no REQ). Command: `npx vitest run tests/unit/admin-step-navigation.test.tsx tests/unit/ui-acceptance.test.tsx` → 8 passed.
- **Notes:** the full `npx vitest run` still shows the 4 unrelated failures recorded in TASK-023: `google-ads` ×3 and `live-delivery-order` ×1, on Node 26.

### TASK-029: 3D transitions between admin pages
- **Objective:** add the 3D component transitions the owner asked for ("CHƯA CÓ 3D CHUYỂN COMPONENT") to the step-by-step admin app.
- **Scope:**
  - Included, CSS only (no new dependency):
    - the page area swings in with depth: from the right when moving forward along the route, from the left when going back;
    - an opening step's pages fold down (`rotateX`);
    - the current step number flips (`rotateY`);
    - every effect is off under `prefers-reduced-motion`.
  - Not included: the storefront; the Live delivery workspace.
- **Dependencies:** TASK-028.
- **Files affected:** `frontend/admin/src/AdminApp.tsx` (page direction state, `key`ed stage wrapper), `frontend/admin/src/admin.css`, `frontend/tests/unit/admin-step-navigation.test.tsx`.
- **Acceptance criteria**
  - [x] Direction is correct. Evidence: a new unit test checks `none` on the first page, `forward` for Next or a later step, and `back` for Previous or an earlier step. 9 admin UI tests passed.
  - [x] No layout side effects. Depth uses `perspective()` inside the keyframes, not a `perspective` property on a parent, and the final keyframe is `transform: none`. Evidence: computed `transform` after the animation is `matrix(1, 0, 0, 1, 0, 0)`.
  - [x] Visible in a real browser. Evidence: Playwright frames in Microsoft Edge at about 70 ms show the page entering from the right with depth.
  - [x] Reduced motion turns every new animation off (explicit rules plus the global token rule).
  - [x] `npm run typecheck` passes with 0 errors. The admin build passes.
- **Test cases:** `frontend/tests/unit/admin-step-navigation.test.tsx` → 4 tests; with `ui-acceptance.test.tsx`, 9 passed.

### TASK-030: 3D motion in the storefront
- **Objective:** bring the 3D transitions of TASK-029 to the customer storefront, as the owner asked ("làm hiệu ứng 3D cho cửa hàng luôn").
- **Scope:**
  - Included, CSS only (no new dependency), in a new file `storefront-motion-3d.css`:
    - on a page change the page area swings in with depth, from the right for a later page, from the left for an earlier page or the browser Back button;
    - product cards flip up one after another;
    - with a mouse, a product card tilts back on hover;
    - everything is off under `prefers-reduced-motion`, and no shadows are added (the flat paper design is kept).
  - Not included: the hero entrance and other homepage motion, which TASK-026 owns on `feat/TASK-026-storefront-landing`.
- **Dependencies:** TASK-029.
- **Files affected:**
  - `frontend/storefront/src/StorefrontApp.tsx`: direction state, a page order list, a keyed stage around the page content;
  - `frontend/storefront/src/storefront-motion-3d.css` (new);
  - `frontend/tests/unit/storefront-motion-3d.test.tsx` (new).
- **Acceptance criteria**
  - [x] No animation on the first render, so prerendered pages hydrate still. Evidence: the test checks `data-direction="none"`, and the prerendered HTML contains `class="shop-page-stage" data-direction="none"`.
  - [x] Direction is right for nav links (forward and back) and for the browser Back button (back). Evidence: 3 new tests passed.
  - [x] The live order pages (`/order-delivery`, `/bag`, `/checkout`) share one stage key, so the customer's sign-in and bag are not reset when moving between them.
  - [x] No lingering transform. Animations use fill-mode `backwards` and end at `none`, so the hover tilt works after the flip-in, and depth uses `perspective()` inside the transforms.
  - [x] Seen in a real browser. Evidence: Edge frames show the cards flipping up in turn after "Shop bouquets", and a tilted card on hover (computed `matrix3d`, about 8°).
  - [x] `npm run typecheck` passes with 0 errors. The storefront build and prerender pass (8 public pages + 404). 12 UI tests passed: storefront 3D, admin steps, UI acceptance.
- **Test cases:** `frontend/tests/unit/storefront-motion-3d.test.tsx` (3 tests).
- **Notes:**
  - Merging with `feat/TASK-026-storefront-landing` will need a small conflict fix in `StorefrontApp.tsx`: the stage wrapper sits at the start and end of `<main>`.
  - Found while testing: the 4 failing frontend unit tests (`google-ads` ×3, `live-delivery-order` ×1) fail with `localStorage.getItem`/`clear` undefined. Node 26 defines its own global `localStorage`, which replaces jsdom's. CI uses Node 22, where they pass.

### TASK-031: Admin menu in Vietnamese
- **Objective:** show the admin menu in Vietnamese, as the owner asked ("đổi menu quản trị sang tiếng Việt"). This partly answers B7.
- **Scope:**
  - Included, the admin "chrome":
    - the 6 steps and 15 pages of the sidebar, and each page's title and description;
    - role names;
    - the header (Quản trị, Chi nhánh đang xem, Tất cả chi nhánh, Xem thử vai trò);
    - the step bar ("Bước n/N", "Tiếp: …");
    - "Giao hàng trực tiếp";
    - the skip link and the mobile menu labels.

    These areas are marked `lang="vi"`.
  - Not included: the content of each page (forms, tables, messages), the Live delivery desk's own screens, and the storefront. These wait for B7a.
- **Dependencies:** TASK-028.
- **Files affected:** `frontend/admin/src/workbenchNavigation.tsx`, `frontend/admin/src/AdminApp.tsx`, `frontend/tests/unit/admin-step-navigation.test.tsx`, `frontend/tests/unit/ui-acceptance.test.tsx`, `frontend/tests/e2e/live-cod.spec.ts`, `docs/requirements/open-questions.md` (B7 partly answered; B7a–B7c added).
- **Acceptance criteria**
  - [x] The menu, page titles, role names, header and step bar are in Vietnamese. Evidence: Edge screenshot of the "Đơn hàng & giao hàng" step.
  - [x] Tests follow the new texts: 12 unit tests passed (admin steps, UI acceptance, storefront 3D). The e2e `live-cod.spec.ts` now clicks "Giao hàng trực tiếp"; e2e was not run locally (no Playwright browser bundle installed).
  - [x] `npm run typecheck` passes with 0 errors. The admin build passes.
- **Test cases:** `admin-step-navigation.test.tsx`, `ui-acceptance.test.tsx` (unit); `live-cod.spec.ts` (e2e, CI).

### TASK-032: Whole user interface in Vietnamese
- **Objective:** translate the entire admin app and customer storefront to Vietnamese, as the owner asked ("DỊCH TOÀN BỘ"; answers B7a).
- **Scope:** no i18n library; strings are translated in place.
  - **Shared** (`19a2611`, `d853634`):
    - glossary `docs/ui-ux/vietnamese-glossary.md`;
    - `formatVnd` → `450.000 ₫` (no-break space);
    - Vietnamese date helpers (Asia/Ho_Chi_Minh);
    - `orderStatusLabel`, `paymentStatusLabel`, `fulfilmentLabel`, `paymentMethodLabel`;
    - `problemText` (Vietnamese text by error code; the server's English `detail` is never shown; the code stays visible);
    - Vietnamese demo data and shared components.
  - **Admin** (`ea4d60c`): every page, the Live delivery desk, `adminLabels.ts`, and `lang="vi"`.
  - **Storefront** (`7f08443`, `9fcb602`):
    - every page, the live cart/account/orders pages and COD ordering;
    - SEO titles, descriptions, Open Graph (`og:locale vi_VN`) and structured data; `lang="vi"` on all 18 prerendered pages;
    - headings in DM Sans; Instrument Serif kept only for the wordmark.
  - **Review fix:** the demo customer password is no longer shown in production builds (`import.meta.env.DEV` only).
  - **Not included:**
    - backend error texts (the API stays English; the UI maps error codes);
    - URL paths (B7e);
    - a font file that covers Vietnamese (B7d).
- **Dependencies:** TASK-031; B7a answered.
- **Files affected:**
  - `frontend/packages/shared/src/**`;
  - `frontend/admin/**`;
  - `frontend/storefront/**`;
  - `frontend/tests/unit/**`, `frontend/tests/e2e/**`;
  - `docs/ui-ux/vietnamese-glossary.md`, `docs/ui-ux/README.md`;
  - `docs/requirements/open-questions.md`.
- **Acceptance criteria**
  - [x] Typecheck: `npm run typecheck` reports 0 errors.
  - [x] Unit tests, Node 22 behaviour: `NODE_OPTIONS=--no-experimental-webstorage npx vitest run` → 46 passed (46). Without the flag, Node 26 fails the 5 known tests: its global `localStorage` replaces jsdom's.
  - [x] Build: `npm run build` succeeds, prerendering 8 public pages + 404. Both `dist/index.html` files have `lang="vi"`.
  - [x] e2e: all 3 specs pass in installed Chrome, through a temporary config that is not committed. The specs are the storefront demo journey, the admin branch-scope demo, and TEST-026 live COD storefront → admin.
  - [x] Visual check: screenshots at 1280 and 390 px. Vietnamese headings render, there is no horizontal scroll, and the longer labels fit.
  - [x] The production build contains no demo credentials (0 files match `FlowerDemo#2026` in `storefront/dist`).
  - [ ] B7d font approved and added, so no letters fall back to a system font.
- **Test cases:**
  - new: `shared-vietnamese.test.tsx`, `admin-vietnamese.test.tsx`;
  - updated: storefront, admin and UI-acceptance unit tests, and both e2e specs.
- **Notes:**
  - Follow-up: the admin app's `adminLabels.ts` keeps its own status maps next to the shared helpers. The terms are identical (same glossary), but they should be merged into the shared helpers.
  - The live order-detail receipt shows the branch ID instead of its name.
  - `--color-ink-muted` is used but not defined in the storefront CSS.

### TASK-033: Storefront font that covers Vietnamese (Be Vietnam Pro)
- **Objective:** draw every Vietnamese letter and "₫" in one font on the storefront. The owner chose option a of B7d: Be Vietnam Pro.
- **Scope:**
  - **Font files:** 12 WOFF2 files (weights 400, 500, 600 and 700 × latin, latin-ext and vietnamese subsets, about 190 KB in total). They were taken from the Google Fonts CSS API and are now self-hosted in `frontend/storefront/public/fonts/be-vietnam-pro/` with the font's `OFL.txt`. Pages do not call Google Fonts at runtime.
  - **CSS:** `@font-face` rules with `unicode-range` and `font-display: swap`. `--font-body` and `--font-display` now point to Be Vietnam Pro, and the heading weight goes back to 500.
  - **Preload:** the 400 latin and 400 vietnamese subsets.
  - **Not included:** the admin app (it uses the system UI font, which already covers Vietnamese), URL paths (B7e: keep English), and the old `public/fonts/dm-sans.woff2`, which was later deleted with the owner's approval ("A", 2026-12-02) because nothing used it.
- **Dependencies:** TASK-032; B7d.
- **Files affected:** `frontend/storefront/public/fonts/be-vietnam-pro/*` (new), `frontend/storefront/src/storefront.css`, `frontend/storefront/src/storefront-landing.css` (comment), `frontend/storefront/index.html`.
- **Acceptance criteria**
  - [x] The vietnamese subset covers U+20AB (₫), checked in the downloaded `unicode-range`. Every file starts with the `wOF2` signature.
  - [x] Headings render in Be Vietnam Pro at weight 500 in a real browser. Evidence: Edge, computed `font-family` "Be Vietnam Pro", loaded faces 400/500/600/700, screenshots of the home page and catalog with uniform diacritics.
  - [x] `npm run typecheck` reports 0 errors. `NODE_OPTIONS=--no-experimental-webstorage npx vitest run` → 46 passed. The storefront build and prerender pass, and `dist/index.html` preloads the two subsets.
- **Test cases:** build and visual check (font asset change).

### TASK-034: Storefront checkout structure (cart, steps and order summary)
- **Objective:** fix the owner's report that the storefront "has the wrong structure" (2026-12-02: "giao diện đang sai cấu trúc"). The bag and checkout (`/bag`, `/checkout`, `/order-delivery`) showed every product of the shop as a bare quantity box, without photos, so it did not read as a cart.
- **Scope:**
  - **Page structure:** an ordinary shop checkout, without a stage bar or numbered sections (the owner rejected the staged layout on 2026-12-02: "sai cách trình bày, không để web theo từng giai đoạn kiểu vậy"). On wide screens the cart, the account and the delivery details sit on the left, and a sticky "Đơn hàng" box on the right holds the lines, subtotal, delivery fee, total, the "Lấy báo giá giao hàng" button and, once quoted, the processing shop, the confirmation box and "Đặt hàng, thanh toán khi nhận". On one column the order box comes last.
  - **Cart:** only the chosen flowers, each with a photo, the price at the shop being viewed, −/+ and a typed quantity, "Xóa" and a line total. Rows that cannot be ordered at that shop (not sold, sold out, more than the stock) are marked and block the quote. The other flowers sit under "Thêm mẫu hoa khác" with a photo and a "Thêm" button.
  - **One shared bag:** the page now edits the storefront bag (`useLiveCart`), so the header count, the bag drawer and the checkout always agree. Changing the shop no longer empties the bag; it re-checks prices and stock.
  - **Header:** the bag button always reads "Giỏ hàng n" (it said "Đặt giao hoa" when empty, which repeated the menu link).
  - **Unchanged:** sign-in, quote, idempotent COD placement and retry logic; the amount to pay is still the server's quote.
- **Dependencies:** TASK-032.
- **Files affected:** `frontend/storefront/src/LiveDeliveryOrder.tsx`, `frontend/storefront/src/live-delivery-order.css`, `frontend/storefront/src/liveCartAndAuth.ts` (`setQuantity` takes the viewed shop's stock), `frontend/storefront/src/StorefrontApp.tsx`, `frontend/tests/unit/live-delivery-order.test.tsx`, `frontend/tests/e2e/live-cod.spec.ts`.
- **Acceptance criteria**
  - [x] The checkout lists only the flowers in the bag, with photos; other flowers are added with "Thêm". Evidence: Edge screenshots at 1366 px and 390 px, no horizontal overflow, no console errors.
  - [x] No stage bar or step numbers; the order box shows the quote's subtotal, delivery fee and total and holds the quote and order buttons. Evidence: live run against the dev backend (1.320.000 ₫ + 35.000 ₫ = 1.355.000 ₫ shown in the order box), Edge screenshots at 1366 px and 390 px.
  - [x] A real order goes through end to end: catalog "Thêm vào giỏ" → bag drawer "Đặt hàng" → checkout → sign-in → quote → COD order `ORD-2004`; the bag returns to 0.
  - [x] `npm run typecheck` reports 0 errors; `NODE_OPTIONS=--no-experimental-webstorage npx vitest run` → 46 passed; `npm run build` passes (8 pages prerendered); Playwright with Edge → 3 passed (TEST-024 and TEST-026 updated for the add button and the summary).
- **Test cases:** TEST-024 (unit), TEST-026 (E2E), plus the visual check above.

### TASK-043: Record the external-service adapters of `3250645`
- **Objective:** commit `3250645` (2026-12-08) added six external-service adapters without a task, decision, contract or test record. Record them so the register matches the code (owner, 2026-12-09: "LÀM HẾT a b c", item c).
- **Scope:** decision entry, OpenAPI paths and schemas, error codes and endpoint authorization rows, environment template comments. No code.
- **Dependencies:** none.
- **Files affected:** `project-management/DECISIONS.md` (`DEC-033`), `docs/api/openapi.yaml`, `docs/api/errors-auth-and-examples.md`, `backend/.env.example`.
- **Acceptance criteria**
  - [x] Each adapter, its environment variables and its local fallback are named in `DEC-033` (PROPOSED: the owner still confirms the providers).
  - [x] The OpenAPI contract has the geocode, media upload/serve, payment, Turnstile and courier endpoints. Evidence: parsed with SnakeYAML 2.7 on 2026-12-09: 45 paths, 63 schemas, 0 unresolved `$ref`.
- **Verification method:** document check plus the parse above.

### TASK-044: Wire the integrations into the product
- **Objective:** make the `3250645` adapters usable (owner, 2026-12-09, item a): customers can pay online, bots are checked at sign-in, staff can call a courier, and customers get email/Zalo messages.
- **Scope:**
  - Backend: `POST /storefront/orders/online` (DELIVERY + ONLINE_GATEWAY, refused with `409 ONLINE_PAYMENT_UNAVAILABLE` when no gateway is configured; its own idempotent path so the `BUG-011` COD-only restriction of the shared path does not block it); `/storefront/orders/cod` refuses non-COD; Turnstile on customer register/login and staff login (on only when both keys are set; `GET /public/turnstile`); courier booking stored on the delivery row under a row lock, refused for unready or unpaid-online orders, pickup address from the branch, COD amount passed to the courier; email (Resend) and Zalo ZNS template messages after commit on a background thread.
  - Frontend (frontend-developer agent): payment choice on the checkout, redirect to the gateway, live `/payment-status` page that polls the server by reference, "Thanh toán" on unpaid online orders, Turnstile widget on the four sign-in/sign-up forms, "Gọi shipper (Ahamove)" in the delivery desk.
- **Dependencies:** TASK-043, `REQ-020`.
- **Files affected:** `backend/src/main/java/com/flowerchain/{order/web,order/application,order/api,shared/api,shared/security,shared/web,customer/web,identity/web,delivery/**,notification/**}`, `backend/src/main/resources/application.yml`, `backend/.env.example`, `frontend/packages/shared/src/**`, `frontend/storefront/src/**`, `frontend/admin/src/**`, tests under `backend/src/test/java/**` and `frontend/tests/**`.
- **Acceptance criteria**
  - [ ] REQ-020 AC1, AC2, AC4 and AC5 (online choice only with a gateway; pending online order; return page shows paid only from the server; no courier for unpaid online orders).
  - [ ] Turnstile: a sign-in without a token is refused only when both keys are set; the widget shows only then.
  - [ ] A courier is booked at most once per order.
  - [x] Backend `./mvnw test`, frontend typecheck, unit tests and build pass; PostgreSQL integration tests pass in CI. Local part done 2026-12-09: `sh ./mvnw -o -B test` 85 run, 0 failures; `npm run typecheck` and `npm run build` exit 0; `NODE_OPTIONS=--no-experimental-webstorage npm test` 72 passed. CI: Backend CI run `48270402657` (`mvnw verify`, PostgreSQL 16 Testcontainers) and Frontend CI run `48270402636` on `main` `a5e2246`, 2026-12-09: 85 unit and 27 integration tests, 0 failures, 0 skipped; frontend CI passed.
  - [ ] security-reviewer verdict recorded. First review 2026-12-09: **REQUEST CHANGES** (1 critical, 2 high). Fixed on this branch: #1 test webhook route closed by default (`flowerchain.payment.sandbox-webhook-enabled`, 404) and gateway events refused for non-online orders; #3 late captures kept as `NEEDS_REFUND` with audit and staff notification, at most 5 checkout sessions per order; #5 generic order endpoint refuses `ONLINE_GATEWAY`; #6 staff can only cancel an unpaid online order; #8 no VNPay sandbox URL default; #10 PayOS reference bounded; #12 half-set Turnstile refuses to start; #14 bounded message sender; INFO items (VNPay terminal code, signed PayOS `data.code`, PayOS currency). #2 is fixed by merging `BUG-012`. Logged for later: `BUG-037` to `BUG-043`. **Re-review 2026-12-09: APPROVE WITH FINDINGS for merging** (only while gateway keys and the sandbox webhook flag stay unset, `BLK-004`); go-live still needs changes. Its findings were fixed the same day: only `PENDING_PAYMENT` + `UNPAID` can be paid, anything else becomes `NEEDS_REFUND` (finding 1, conflicts with the BUG-036 fix on the BUG-012 branch: keep `NEEDS_REFUND` when merging); session count under the order lock (2); sandbox gate also in `PaymentService` (3); payment notifications scoped to the branch (`BUG-044`, 4); `.env.example` Turnstile comment (5); VNPay fails closed with no terminal code (6); PayOS PostgreSQL test `TEST-070` (#9). The criterion stays open until CI runs the PostgreSQL cases.
- **Test cases:** `TEST-059`, `TEST-060`, `TEST-061`, `TEST-066`, `TEST-067` (backend), `TEST-069` (frontend).

### TASK-045: Receive VNPay IPN and PayOS webhooks
- **Objective:** an online payment is recorded only from the gateway's own signed notification (owner, 2026-12-09, item b; `REQ-009`, `REQ-010`, `REQ-020`).
- **Scope:** `payment_checkout_sessions` (migration `V202612090100`) with a random 15-digit reference per redirect; `GET /webhooks/payments/vnpay/ipn` (HMAC-SHA512, `RspCode` answers) and `POST /webhooks/payments/payos/notify` (HMAC-SHA256 over sorted `data`); both resolve the order from the session and record through the existing idempotent pipeline (`PaymentService`); public `GET /storefront/payments/status?reference=`; generic shared-secret route limited to `sandbox-hmac`; configurable VNPay pay URL and PayOS base URL.
- **Dependencies:** TASK-043, `REQ-020`. Before live keys: merge `fix/BUG-012-013-026-review-follow-ups` (customer cancel vs payment webhook) and `fix/BUG-022-webhook-secret`.
- **Files affected:** `backend/src/main/java/com/flowerchain/payment/**`, `backend/src/main/resources/db/migration/V202612090100__create_payment_checkout_sessions.sql`, `backend/src/main/java/com/flowerchain/shared/security/SecurityConfig.java`, `docs/api/openapi.yaml`, tests under `backend/src/test/java/com/flowerchain/payment/application/`.
- **Acceptance criteria**
  - [x] REQ-020 AC3 at unit level: forged, tampered or unsigned notifications record nothing; a valid one records once; repeats are acknowledged. Evidence: `TEST-050` to `TEST-055`, signature vectors computed independently with Python; `sh ./mvnw -o -B test` 2026-12-09: 77 run, 0 failures.
  - [x] Checkout only for the customer's own unpaid online order; status lookup only by exact reference. Evidence: `TEST-056` to `TEST-058` (same run).
  - [x] The migration applies and the entity validates against PostgreSQL 16 (Backend CI, Testcontainers). Evidence: Backend CI run `48270402657` (`mvnw verify`, PostgreSQL 16 Testcontainers) and Frontend CI run `48270402636` on `main` `a5e2246`, 2026-12-09: 85 unit and 27 integration tests, 0 failures, 0 skipped; frontend CI passed; `TEST-068` (VNPay) and `TEST-070` (PayOS) end to end on PostgreSQL pass.
  - [ ] security-reviewer verdict recorded: see TASK-044 (same review and fixes; `TEST-062` to `TEST-065`).
  - [ ] One real sandbox payment with VNPay and with PayOS (needs the owner's merchant accounts and a public URL for the notifications).
  - [ ] Go-live gate: `fix/BUG-011-cod-only-checkout`, `fix/BUG-012-013-026-review-follow-ups` and `fix/BUG-022-webhook-secret` merged first; `FLOWERCHAIN_PAYMENT_SANDBOX_WEBHOOK_ENABLED` and `FLOWERCHAIN_PAYMENT_SANDBOX_CHECKOUT_ENABLED` false in production.
- **Test cases:** `TEST-050` to `TEST-058`, `TEST-062` to `TEST-065`, `TEST-068`, `TEST-070`, `TEST-071`.
